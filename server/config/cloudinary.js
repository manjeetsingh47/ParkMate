import { v2 as cloudinary } from "cloudinary";
import env from "./env.js";

const credentials = {
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
};

cloudinary.config(credentials);

export async function uploadParkingPhoto(file) {
  if (!credentials.cloud_name || !credentials.api_key || !credentials.api_secret) {
    const error = new Error(
      "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET on the server."
    );
    error.statusCode = 503;
    throw error;
  }

  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        { folder: "parkmate/locations", resource_type: "image" },
        (uploadError, result) => {
          if (uploadError) {
            console.error("Cloudinary parking photo upload failed:", uploadError.message);
            const error = new Error("Cloudinary could not store the parking photo.");
            error.statusCode = 502;
            reject(error);
            return;
          }

          if (!result?.secure_url || !result.public_id) {
            const error = new Error("Cloudinary returned an incomplete parking photo result.");
            error.statusCode = 502;
            reject(error);
            return;
          }

          resolve({ url: result.secure_url, publicId: result.public_id });
        }
      )
      .end(file.buffer);
  });
}

export async function deleteParkingPhoto(publicId) {
  if (!publicId) return;
  await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
}
