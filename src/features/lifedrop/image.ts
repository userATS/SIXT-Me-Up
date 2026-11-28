export const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
];

export interface LifeDropImage {
  name: string;
  size: number;
  type: string;
  dataUrl: string;
}

export function validateImage(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return "Please upload a PNG, JPEG or WebP image.";
  }

  if (file.size === 0) {
    return "The selected image is empty.";
  }

  if (file.size > MAX_IMAGE_SIZE) {
    return "Your image must be smaller than 5 MB.";
  }

  return null;
}

export function readImage(file: File): Promise<LifeDropImage> {
  return new Promise((resolve, reject) => {
    const validationError = validateImage(file);

    if (validationError) {
      reject(new Error(validationError));
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Could not read the image."));
        return;
      }

      resolve({
        name: file.name,
        size: file.size,
        type: file.type,
        dataUrl: reader.result,
      });
    };

    reader.onerror = () => {
      reject(new Error("Could not read the image."));
    };

    reader.onabort = () => {
      reject(new Error("Image reading was cancelled."));
    };

    reader.readAsDataURL(file);
  });
}