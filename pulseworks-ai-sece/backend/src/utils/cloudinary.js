import { v2 as cloudinary } from "cloudinary";

const getConfiguredCloudinary = () => {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
        throw new Error("Cloudinary configuration is incomplete.");
    }

    if (apiKey === apiSecret) {
        throw new Error("CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET must be different.");
    }

    cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
    });

    return cloudinary;
};

export const uploadImage = (buffer) =>
    new Promise((resolve, reject) => {
        getConfiguredCloudinary().uploader
            .upload_stream(
                { folder: "pulseworks/tasks", resource_type: "image" },
                (error, result) => {
                    if (error) {
                        reject(error);
                        return;
                    }

                    if (!result?.secure_url || !result.public_id) {
                        reject(new Error("Cloudinary returned incomplete image details."));
                        return;
                    }

                    resolve({
                        secureUrl: result.secure_url,
                        publicId: result.public_id,
                    });
                }
            )
            .end(buffer);
    });

export const deleteImage = (publicId) =>
    getConfiguredCloudinary().uploader.destroy(publicId, {
        resource_type: "image",
    });
