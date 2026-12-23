
const notFound = (req, res, next) => {
  const error = new Error(`Route not found: ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || res.statusCode || 500;

  if (statusCode === 200) {
    statusCode = 500;
  }

  let message = err.message || "Internal Server Error";

  if (err.code === 11000) {
    statusCode = 409;
    message = "This record already exists.";
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid resource ID.";
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Please check the submitted information.";
  } else if (err.name === "MulterError") {
    statusCode = 400;

    if (err.code === "LIMIT_FILE_SIZE") {
      message = "Image size must not exceed 5MB.";
    } else if (err.code === "LIMIT_FILE_COUNT") {
      message = "You can upload a maximum of 10 images.";
    } else {
      message = "File upload failed.";
    }
  } else if (statusCode >= 500 && process.env.NODE_ENV === "production") {
    message = "Something went wrong. Please try again later.";
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === "development" && {
      stack: err.stack
    })
  });
};

module.exports = {
  notFound,
  errorHandler
};
