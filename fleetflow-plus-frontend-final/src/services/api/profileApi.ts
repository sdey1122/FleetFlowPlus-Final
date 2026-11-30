import { http } from "./axiosInstance";
import type { IApiResponse } from "../../types/interface/IApiResponse";
import type { IUser } from "../../types/interface/IUser";
import type { IProfileUpdate } from "../../types/interface/IProfileUpdate";
import type {
  IEmailChangeRequest,
  IEmailChangeVerify,
} from "../../types/interface/IEmailChangeRequest";
export const profileApi = {
  update: async (body: IProfileUpdate) =>
    (await http.patch<IApiResponse<IUser>>("auth/profile", body)).data.data,
  requestEmail: async (body: IEmailChangeRequest) =>
    (
      await http.post<IApiResponse<{ expiresIn: number }>>(
        "auth/profile/email/request",
        body,
      )
    ).data.data,
  verifyEmail: async (body: IEmailChangeVerify) =>
    (await http.post<IApiResponse<IUser>>("auth/profile/email/verify", body))
      .data.data,
};
