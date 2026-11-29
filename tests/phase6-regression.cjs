/* eslint-disable @typescript-eslint/no-require-imports -- standalone CommonJS offline regression runner */
/* Offline regression checks: no credentials, no MCP/LLM network calls. */
const assert = require('node:assert/strict');
const { test } = require('node:test');
process.env.LLM_GW_API_KEY ||= 'offline-test-only';

const { normalizeSixtOffers } = require('../src/features/sixt/normalize.ts');
const { readNearbyBranches, discoverStations } = require('../src/features/sixt/locations.ts');
const { createEmptyContext } = require('../src/features/intelligence/context.ts');
const { updateRentalField, addRentalPreference } = require('../src/features/intelligence/state.ts');
const { applyConversationUpdates } = require('../src/features/intelligence/conversation-state.ts');
const { resolveConfigurationPreferences } = require('../src/features/reality-check/configuration-preferences.ts');
const { conciseSuggestionCopy } = require('../src/features/proactive/intelligence.ts');
const { determineRentalAction } = require('../src/features/intelligence/actions.ts');
const { CustomerProfileSchema } = require('../src/types/customer.ts');

const rawOffer = (overrides = {}) => ({
  offer_id: 'A', offer_matrix_id: 'matrix', title: 'Peugeot E-208',
  subtitle: 'or similar', group_type: 'HATCHBACK', body_style: 'Hatchback',
  transmission_type: 'automatic', passengers_count: 5, bags_count: 2,
  is_electric: true, is_hybrid: false,
  price_total: { display_amount: { currency_code: 'EUR', value: 55.97 } },
  price_per_day: { display_amount: { currency_code: 'EUR', value: 18.66 } },
  ...overrides,
});
const response = offers => ({
  offers, offer_matrix_id: 'matrix', pickup_location: 'Munich Airport', return_location: 'Munich Airport',
  pickup_date_time: '2026-12-18T10:00:00', return_date_time: '2026-12-20T18:00:00',
  total_offers: offers.length, page: 1, page_size: 20, total_pages: 1, has_more: false, next_step: 'CreateBooking',
});
const branch = (id, name) => ({ location_id: id, title: name, type: 'branch', is_sixt_branch: true });
const city = { location_id: 'CITY:1', title: 'Munich', type: 'city', is_sixt_branch: false };
const airport = branch('BRANCH:11','Munich Airport');
const central = branch('BRANCH:12','Munich Central Station');
const fakeMcp = (suggestions, nearby) => {
  const calls = [];
  return { calls, async callTool({name, arguments: args}) {
    calls.push({name, args});
    if (name === 'SuggestLocations') return {structuredContent: { next_step: 'SelectLocation', suggestions: suggestions.map(location => ({location})) }};
    if (name === 'SelectLocation') return { structuredContent: nearby };
    throw Error('Unexpected tool: ' + name);
  }};
};

test('D01: keep normal provider capacity and price exactly', () => {
  const result = normalizeSixtOffers(response([rawOffer()]));
  assert.equal(result.offers[0].passengerCount, 5);
  assert.equal(result.offers[0].luggageCount, 2);
  assert.equal(result.offers[0].totalPrice.amount, 55.97);
  assert.equal(result.excludedOffers, 0);
});
test('D01: quarantine known corrupted MINI signature without inventing capacity', () => {
  const result = normalizeSixtOffers(response([rawOffer(), rawOffer({offer_id:'B', title:'MINI Clubman', passengers_count:18, bags_count:225})]));
  assert.equal(result.excludedOffers,1);
  assert.deepEqual(result.offers.map(x => x.id), ['A']);
});
test('D01: conflicting duplicate IDs quarantined; identical duplicates deduplicated', () => {
  const result = normalizeSixtOffers(response([rawOffer(),rawOffer({bags_count:3}),rawOffer({offer_id:'B'}),rawOffer({offer_id:'B'})]));
  assert.equal(result.excludedOffers,2);
  assert.deepEqual(result.offers.map(x => x.id), ['B']);
});
test('D01: reject inconsistent matrix identity even when corrupted offer would be excluded', () => {
  assert.throws(() => normalizeSixtOffers(response([rawOffer({offer_matrix_id:'other'})])), /matrix/i);
});
test('D08: city expansion returns only explicitly marked branches', () => {
  const rows = readNearbyBranches({branches: [{location:airport},central,city,{location_id:'fake',title:'Unverified'}, {...branch('closed','Closed'),is_serviceable:false}]});
  assert.deepEqual(rows.map(x => x.id), ['BRANCH:11','BRANCH:12']);
});
test('D08: exact city expands through SuggestLocations then SelectLocation; no GetOffers', async () => {
  const client = fakeMcp([city], {nearby_branches:[airport, central]});
  const found = await discoverStations(client, {query:'Munich',purpose:1});
  assert.equal(found.broadLocation,true);
  assert.deepEqual(found.stations.map(x=>x.id), ['BRANCH:11','BRANCH:12']);
  assert.deepEqual(client.calls.map(x=>x.name), ['SuggestLocations','SelectLocation']);
  assert.equal(client.calls[1].args.location_id, 'CITY:1');
  assert.equal(client.calls[1].args.location_purpose, 1);
});
test('D08: exact airport uses direct provider suggestions without city selection', async () => {
  const client = fakeMcp([airport,city], {});
  const found = await discoverStations(client, {query:'Munich Airport'});
  assert.equal(found.broadLocation,false);
  assert.equal(found.stations[0].id, 'BRANCH:11');
  assert.equal(client.calls.length, 1);
});
test('D08: ambiguous city/address is not selected automatically', async () => {
  const client = fakeMcp([city,{...city,location_id:'CITY:2'}], {});
  const found = await discoverStations(client, {query:'Munich'});
  assert.equal(found.broadLocation,true);
  assert.equal(found.stations.length,0);
  assert.equal(client.calls.length,1);
});
function contextWithStation() {
  let c = createEmptyContext();
  c = updateRentalField(c,'pickupLocation',{name:'Munich Airport',stationId:'BRANCH:11',searchQuery:'Munich'}, {source:'sixt',status:'confirmed'});
  c = updateRentalField(c,'returnLocation',{name:'Munich Airport',stationId:'BRANCH:11',searchQuery:'Munich'}, {source:'system',status:'suggested'});
  return c;
}
test('D08: same-station edit preserves selected station ID and query, ignores model ID', () => {
  const c=contextWithStation();
  const result=applyConversationUpdates(c,{message:'OK',updates:{pickupLocation:{name:'Munich Airport',stationId:'invented'}},strengths:{},additionalPreferences:[]});
  assert.equal(result.context.pickupLocation.value.stationId,'BRANCH:11');
  assert.equal(result.context.pickupLocation.value.searchQuery,'Munich');
  assert.equal(result.context.returnLocation.value.stationId,'BRANCH:11');
});
test('D08: changed city clears old station ID and search query', () => {
  const c=contextWithStation();
  const result=applyConversationUpdates(c,{message:'OK',updates:{pickupLocation:{name:'Rome',stationId:'invented'}},strengths:{},additionalPreferences:[]});
  assert.deepEqual(result.context.pickupLocation.value,{name:'Rome',stationId:null});
  assert.deepEqual(result.context.returnLocation.value,{name:'Rome',stationId:null});
});
test('D05: changed rental must never echo model success claim or invented total', () => {
  let c=contextWithStation();
  c=updateRentalField(c,'pickupDateTime','2026-12-18T10:00:00');
  c=updateRentalField(c,'returnDateTime','2026-12-20T18:00:00');
  const result=applyConversationUpdates(c,{message:'Successfully booked at EUR 1.',updates:{transmission:'manual',mileagePreference:'limited'},strengths:{transmission:'required',mileagePreference:'required'},additionalPreferences:[]});
  assert.equal(result.changed,true);
  assert.equal(result.context.transmission.value,'manual');
  assert.equal(result.context.mileagePreference.value,'limited');
  assert.match(result.message,/check manual transmission, limited mileage/);
  assert.doesNotMatch(result.message,/booked|EUR 1/);
});
test('D02: information-only questions preserve the actual LLM answer and context', () => {
  const c=contextWithStation();
  const message='Unlimited mileage means no set kilometre allowance.';
  const result=applyConversationUpdates(c,{message,updates:{},strengths:{},additionalPreferences:[]});
  assert.equal(result.changed,false);
  assert.equal(result.message,message);
  assert.deepEqual(result.context,c);
});
test('D09: incomplete rental stays in information collection; dates still required', () => {
  const action=determineRentalAction(contextWithStation());
  assert.equal(action.type,'ask_question');
  assert.equal(action.question.field,'pickupDateTime');
});
test('Regression: add → remove → add again restores latest intent', () => {
  let c=contextWithStation();
  for(const text of ['Need 1 additional driver','Remove additional driver','Need 1 additional driver']) c=addRentalPreference(c,text,'required');
  assert.equal(c.additionalPreferences.length,3);
  const result=resolveConfigurationPreferences(c);
  assert.equal(result.preferences.find(x=>x.category==='additional_driver').quantity,1);
});
test('D03: calendar copy is bounded without changing short text', () => {
  const text='Explore a car rental for your upcoming Bavarian Alps photography weekend with early sunrise travel and heavy camera gear.';
  assert.equal(conciseSuggestionCopy('Alps photo weekend',60),'Alps photo weekend');
  assert.ok(conciseSuggestionCopy(text,60).length<=60);
  assert.ok(conciseSuggestionCopy(text.repeat(3),145).length<=145);
});
test('Regression: existing passive-memory schema still accepts V2 profile', () => {
  const preferences={transmission:'automatic',mileagePreference:'unlimited',protectionPreference:'comprehensive',spacePreference:null,comfortPreference:null,pricePriority:null};
  const result=CustomerProfileSchema.safeParse({version:2,preferences,observations:[{rentalId:'rental-1',preferences,observedAt:'2026-11-29T04:45:17.517Z'}],updatedAt:'2026-11-29T04:45:17.517Z'});
  assert.equal(result.success,true);
});

const { recommendRental } = require('../src/features/intelligence/recommendation.ts');
const { providerPriceDifference } = require('../src/features/reality-check/pricing.ts');

test('D08: recommendation exposes real station choices before dates, without searching vehicles', async () => {
  const client=fakeMcp([city], {nearby_branches:[airport,central]});
  let c=createEmptyContext();
  c=updateRentalField(c,'pickupLocation',{name:'Munich',stationId:null});
  const result=await recommendRental(c, {
    discover:(location,purpose)=>discoverStations(client,{query:location.searchQuery??location.name,purpose}),
    searchOffers:()=>{throw Error('must not search vehicles yet');},
  });
  assert.equal(result.status,'location_required');
  assert.equal(result.field,'pickupLocation');
  assert.equal(result.query,'Munich');
  assert.equal(result.stations.length,2);
});
test('D08: selected branch, complete dates, round trip searches exact provider ID', async () => {
  const client=fakeMcp([city], {nearby_branches:[airport,central]});
  let c=contextWithStation();
  c=updateRentalField(c,'pickupDateTime','2026-12-18T10:00:00');
  c=updateRentalField(c,'returnDateTime','2026-12-20T18:00:00');
  let sent;
  const result=await recommendRental(c, {
    discover:(location,purpose)=>discoverStations(client,{query:location.searchQuery??location.name,purpose}),
    searchOffers:async args=>{sent=args;return {result:{structuredContent:response([rawOffer()])}};},
  });
  assert.equal(result.status,'ready');
  assert.equal(sent.pickupQuery,'Munich');
  assert.equal(sent.returnQuery,'Munich');
  assert.equal(sent.pickupStationId,'BRANCH:11');
  assert.equal(sent.returnStationId,'BRANCH:11');
  assert.equal(sent.pickupDate,'2026-12-18');
});
test('D06: price change is exact verified total delta, never sum of quotes', () => {
  assert.deepEqual(providerPriceDifference({amount:138.92,currency:'EUR'},{amount:180.45,currency:'EUR'}),{amount:41.53,currency:'EUR'});
  assert.deepEqual(providerPriceDifference({amount:180.45,currency:'EUR'},{amount:138.92,currency:'EUR'}),{amount:-41.53,currency:'EUR'});
  assert.equal(providerPriceDifference({amount:138.92,currency:'EUR'},{amount:180.45,currency:'USD'}),null);
});

test('D05: repeated request does not falsely announce a new provider change', () => {
  const c=addRentalPreference(contextWithStation(),'Need 1 additional driver','required');
  const result=applyConversationUpdates(c,{message:'Driver added successfully',updates:{},strengths:{},additionalPreferences:[{description:'Need 1 additional driver',strength:'required'}]});
  assert.equal(result.changed,false);
  assert.match(result.message,/No new SIXT change/);
});
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const AdaptiveRentalWorkspace = require('../src/features/intelligence/components/AdaptiveRentalWorkspace.tsx').default;
const RentalConversation = require('../src/features/intelligence/components/RentalConversation.tsx').default;
test('D04: no empty YOUR RENTAL card before any details are known', () => {
  const context=createEmptyContext();
  const html=renderToStaticMarkup(React.createElement(AdaptiveRentalWorkspace,{context,action:determineRentalAction(context)}));
  assert.doesNotMatch(html,/<h3[^>]*>Your rental<\/h3>/);
  assert.match(html,/Your ride is taking shape/);
});
test('D09: next question is displayed once, inside the rental assistant', () => {
  const context=contextWithStation();
  const action=determineRentalAction(context);
  const workspace=renderToStaticMarkup(React.createElement(AdaptiveRentalWorkspace,{context,action}));
  const assistant=renderToStaticMarkup(React.createElement(RentalConversation,{context,onUpdate:()=>{},nextQuestion:action.question.message}));
  assert.equal((workspace+assistant).split(action.question.message).length-1,1);
  assert.match(workspace,/<h3[^>]*>Your rental<\/h3>/);
});
