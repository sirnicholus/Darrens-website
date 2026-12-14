import { handleContactRequest } from "../scripts/public-api.ts";

export default {
  fetch(request: Request): Promise<Response> {
    return handleContactRequest(request);
  },
};
