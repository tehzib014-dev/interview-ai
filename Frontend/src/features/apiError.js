export async function getApiErrorMessage(error, fallback) {
  const status = error.response?.status;
  let responseData = error.response?.data;

  if (status === 401 && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("auth:unauthorized"));
  }

  if (responseData instanceof Blob) {
    try {
      responseData = JSON.parse(await responseData.text());
    } catch {
      responseData = null;
    }
  }

  if (status === 429) {
    return responseData?.message || "Too many requests. Try again later.";
  }

  if (status === 413) {
    return responseData?.message || "The request or uploaded file is too large.";
  }

  if (status === 404) {
    return responseData?.message || "The requested resource was not found.";
  }

  if (Array.isArray(responseData?.errors)) {
    return responseData.errors.map((item) => item.message).join(" ");
  }

  if (status === 400 && responseData?.message) {
    return responseData.message;
  }

  if (status >= 500) {
    return "The service is temporarily unavailable. Please try again later.";
  }

  return fallback;
}