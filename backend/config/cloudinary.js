
const cloudinary = require("cloudinary").v2;

const credentials = {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
};

cloudinary.config(credentials);

const isMissingOrPlaceholder = (value) =>
    !value || /^(your_|<.*>|change[_ -]?me)/i.test(value.trim());

const assertConfigured = () => {
    if (Object.values(credentials).some(isMissingOrPlaceholder)) {
        const error = new Error(
            "Cloudinary image uploads are not configured. Set valid CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET values in backend/.env."
        );
        error.code = "CLOUDINARY_NOT_CONFIGURED";
        throw error;
    }
};

module.exports = {
    cloudinary,
    assertConfigured
};
