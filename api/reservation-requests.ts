import { handleReservationRequest } from "../scripts/public-api.ts";

export default {
  fetch(request: Request): Promise<Response> {
    return handleReservationRequest(request);
  },
};
