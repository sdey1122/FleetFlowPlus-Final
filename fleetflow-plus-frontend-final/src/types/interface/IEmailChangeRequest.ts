export interface IEmailChangeRequest {
  email: string;
  password: string;
}
export interface IEmailChangeVerify {
  email: string;
  otp: string;
}
