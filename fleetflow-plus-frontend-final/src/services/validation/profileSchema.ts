import * as yup from "yup";
import { profileAge } from "../helper/profileAge";
export const profileSchema = yup.object({
  bio: yup.string().trim().max(500).default(""),
  dob: yup
    .string()
    .default("")
    .test(
      "adult-dob",
      "Enter a valid date of birth. You must be 18 or older.",
      (v) => !v || (profileAge(v) ?? -1) >= 18,
    ),
});
