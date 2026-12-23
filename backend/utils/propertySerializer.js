const serializeProperty = (property, { includeVerificationDocuments = false } = {}) => {
    const serialized = property && typeof property.toObject === "function"
        ? property.toObject()
        : { ...property };

    if (includeVerificationDocuments) {
        serialized.verificationDocuments = (serialized.verificationDocuments || [])
            .map(({ documentType, uploadedAt }) => ({
                documentType,
                uploadedAt
            }));
    } else {
        delete serialized.verificationDocuments;
    }

    return serialized;
};

module.exports = serializeProperty;
