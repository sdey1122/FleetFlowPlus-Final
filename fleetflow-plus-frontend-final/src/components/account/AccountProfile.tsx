import { useEffect, useRef, useState } from "react";
import {
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  CalendarDays,
  Camera,
  CheckCircle2,
  Fingerprint,
  LockKeyhole,
  Mail,
  Save,
  ShieldCheck,
  Trash2,
  Truck,
  UserRound,
  Warehouse,
} from "lucide-react";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { useAppSelector } from "../../hooks/useAppSelector";
import { useAppDispatch } from "../../hooks/useAppDispatch";
import {
  updateAccountProfile,
  requestAccountEmailChange,
  verifyAccountEmailChange,
} from "../../redux/thunks/profileThunks";
import type { IUser } from "../../types/interface/IUser";
import type { IProfileUpdate } from "../../types/interface/IProfileUpdate";
import { colors as c } from "../../theme/palette";
import { profileSchema } from "../../services/validation/profileSchema";
import { latestAdultDob, profileAge } from "../../services/helper/profileAge";
import { feedback, confirmModal } from "../../services/helper/feedback";
import { apiError } from "../../services/helper/errors";
import { dateTime } from "../../constants/shipment";
const roles = {
  admin: {
    label: "Administrator",
    icon: ShieldCheck,
    description:
      "Manage your personal identity and secure administration account.",
  },
  customer: {
    label: "Customer",
    icon: UserRound,
    description: "Your personal identity for every shipment you book.",
  },
  dispatcher: {
    label: "Dispatcher",
    icon: Warehouse,
    description:
      "Your professional identity for fleet and dispatch operations.",
  },
  driver: {
    label: "Driver",
    icon: Truck,
    description: "Your professional identity on the road.",
  },
};
type AccountRole = keyof typeof roles;
const panel = {
  borderRadius: 3,
  p: { xs: 2, sm: 3 },
  borderColor: c.line,
  display: "grid",
  gap: 2,
  minWidth: 0,
};
function SectionHeading({ title, text }: { title: string; text: string }) {
  return (
    <Box>
      <Typography
        variant="h6"
        sx={{ fontWeight: 850, letterSpacing: "-.035em" }}
      >
        {title}
      </Typography>
      <Typography color="text.secondary" variant="body2" sx={{ mt: 0.4 }}>
        {text}
      </Typography>
    </Box>
  );
}
function LockedField({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ bgcolor: c.ivory, borderRadius: 2, p: 1.75, minWidth: 0 }}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={1}
      >
        <Typography variant="caption" color="text.secondary">
          {label}
        </Typography>
        <LockKeyhole size={14} color={c.muted} />
      </Stack>
      <Typography sx={{ fontWeight: 750, mt: 0.4, overflowWrap: "anywhere" }}>
        {value}
      </Typography>
    </Box>
  );
}
function EmailChange({ user, disabled }: { user: IUser; disabled: boolean }) {
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [otp, setOtp] = useState(""),
    [sent, setSent] = useState(false),
    [busy, setBusy] = useState(false),
    [expires, setExpires] = useState(0),
    [now, setNow] = useState(Date.now());
  const lock = useRef(false);
  useEffect(() => {
    if (!sent) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [sent]);
  const seconds = Math.max(0, Math.ceil((expires - now) / 1000));
  const target = email.trim().toLowerCase();
  const valid =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target) &&
    target.length <= 254 &&
    target !== user.email.toLowerCase();
  const close = () => {
    if (lock.current) return;
    setOpen(false);
    setEmail("");
    setPassword("");
    setOtp("");
    setSent(false);
    setExpires(0);
  };
  const send = async () => {
    if (!valid || !password || lock.current) return;
    lock.current = true;
    setBusy(true);
    const started = Date.now();
    try {
      const result = await dispatch(
        requestAccountEmailChange({ email: target, password }),
      ).unwrap();
      setEmail(target);
      setPassword("");
      setOtp("");
      setNow(Date.now());
      setExpires(started + result.expiresIn * 1000);
      setSent(true);
      feedback.success(
        "Verification code sent to your new email. Your existing email remains active until you confirm the code.",
      );
    } catch (e) {
      feedback.error(apiError(e).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const verify = async () => {
    if (lock.current || !/^\d{6}$/.test(otp) || seconds === 0) return;
    lock.current = true;
    setBusy(true);
    try {
      await dispatch(verifyAccountEmailChange({ email: target, otp })).unwrap();
      lock.current = false;
      close();
      feedback.success(
        "Your new email is verified and saved. Use it the next time you sign in.",
      );
    } catch (e) {
      feedback.error(apiError(e).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <Paper variant="outlined" sx={panel}>
      <SectionHeading
        title="Email & security"
        text="Keep your sign-in address current and verified."
      />
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          flexWrap: "wrap",
          bgcolor: c.ivory,
          p: 2,
          borderRadius: 2,
        }}
      >
        <Mail size={21} color={c.deep} />
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="caption" color="text.secondary">
            Current email
          </Typography>
          <Typography fontWeight={750} sx={{ overflowWrap: "anywhere" }}>
            {user.email}
          </Typography>
        </Box>
        <Chip
          size="small"
          icon={<CheckCircle2 size={14} />}
          color={user.isEmailVerified ? "success" : "warning"}
          label={user.isEmailVerified ? "Verified" : "Unverified"}
        />
      </Box>
      <Button
        variant="outlined"
        color="secondary"
        startIcon={<Mail size={17} />}
        disabled={disabled}
        onClick={() => setOpen(true)}
        sx={{ justifySelf: "start", borderRadius: 2 }}
      >
        Change email
      </Button>
      <Dialog
        open={open}
        onClose={close}
        fullWidth
        maxWidth="xs"
        aria-labelledby="email-change-title"
      >
        <DialogTitle id="email-change-title" sx={{ fontWeight: 850, pb: 1 }}>
          {sent ? "Verify your new email" : "Change your email"}
        </DialogTitle>
        <Box
          component="form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void (sent ? verify() : send());
          }}
        >
          <DialogContent sx={{ display: "grid", gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {sent
                ? `Enter the six-digit code sent to ${target}.`
                : "Confirm your current password and verify the new address. Your existing login stays active until verification succeeds."}
            </Typography>
            {!sent ? (
              <>
                <TextField
                  label="New email address"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={busy}
                  required
                  error={!!email && !valid}
                  helperText={
                    email && !valid
                      ? "Enter a valid, different email address."
                      : ""
                  }
                />
                <TextField
                  label="Current password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={busy}
                  required
                />
              </>
            ) : (
              <>
                <TextField
                  label="Verification code"
                  value={otp}
                  onChange={(e) =>
                    setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  disabled={busy}
                  autoComplete="one-time-code"
                  slotProps={{
                    htmlInput: { inputMode: "numeric", maxLength: 6 },
                  }}
                  required
                  helperText={
                    seconds
                      ? `Code expires in ${seconds}s`
                      : "Code expired. Request another code."
                  }
                />
                <Button
                  color="secondary"
                  size="small"
                  disabled={busy}
                  onClick={() => {
                    setSent(false);
                    setOtp("");
                  }}
                >
                  Change address / request another code
                </Button>
              </>
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3 }}>
            <Button color="secondary" onClick={close} disabled={busy}>
              Cancel
            </Button>
            <Button
              variant="contained"
              type="submit"
              disabled={
                busy ||
                (sent ? otp.length !== 6 || seconds === 0 : !valid || !password)
              }
            >
              {busy ? "Please wait…" : sent ? "Verify & save" : "Send code"}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Paper>
  );
}
function ProfileContent({ user, role }: { user: IUser; role: AccountRole }) {
  const dispatch = useAppDispatch(),
    config = roles[role],
    RoleIcon = config.icon;
  const age = profileAge(user.dob),
    locked = Boolean(user.dob);
  const [image, setImage] = useState<string>(),
    [reading, setReading] = useState(false),
    [busy, setBusy] = useState(false);
  const lock = useRef(false),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const {
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting, isDirty },
  } = useForm({
    resolver: yupResolver(profileSchema),
    defaultValues: { bio: user.bio || "", dob: "" },
  });
  const blocked = busy || isSubmitting || reading;
  const save = async (changes: IProfileUpdate, message: string) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    try {
      const updated = await dispatch(updateAccountProfile(changes)).unwrap();
      if (updated.imageCleanupPending)
        feedback.warning(
          "Your profile was saved. Cloudinary could not remove the previous image yet; cleanup will be retried on your next profile update.",
        );
      else feedback.success(message);
      return true;
    } catch (e) {
      feedback.error(apiError(e).message);
      return false;
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  };
  return (
    <Box
      sx={{
        display: "grid",
        gap: 3,
        maxWidth: 1120,
        mx: "auto",
        width: "100%",
      }}
    >
      <Box>
        <Typography
          variant="overline"
          sx={{ color: c.deep, letterSpacing: 1.6, fontWeight: 800 }}
        >
          {config.label.toUpperCase()} / PERSONAL WORKSPACE
        </Typography>
        <Typography
          variant="h4"
          sx={{ fontWeight: 850, letterSpacing: "-.045em" }}
        >
          My account
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
          {config.description}
        </Typography>
      </Box>
      <Paper
        variant="outlined"
        sx={{ borderRadius: 4, overflow: "hidden", borderColor: c.line }}
      >
        <Box
          sx={{
            position: "relative",
            overflow: "hidden",
            bgcolor: c.ink,
            color: c.ivory,
            px: { xs: 2.5, sm: 4 },
            py: { xs: 3, sm: 4 },
            display: "flex",
            flexWrap: "wrap",
            gap: 2.5,
            alignItems: "center",
          }}
        >
          <Box
            aria-hidden
            sx={{
              position: "absolute",
              width: 230,
              height: 230,
              right: -90,
              top: -100,
              border: `35px solid ${c.sand}19`,
              borderRadius: "50%",
            }}
          />
          <Avatar
            src={image || user.profileImage || undefined}
            sx={{
              width: { xs: 78, sm: 104 },
              height: { xs: 78, sm: 104 },
              border: `4px solid ${c.sand}`,
              bgcolor: c.coral,
              color: c.ink,
              fontSize: 38,
              fontWeight: 850,
            }}
          >
            {user.name?.[0]?.toUpperCase()}
          </Avatar>
          <Box sx={{ flex: "1 1 180px", minWidth: 0, zIndex: 1 }}>
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              sx={{ mb: 0.5 }}
            >
              <RoleIcon size={17} color={c.sand} />
              <Typography
                variant="caption"
                sx={{ color: c.sand, fontWeight: 750 }}
              >
                {config.label} account
              </Typography>
            </Stack>
            <Typography
              variant="h4"
              sx={{
                fontWeight: 850,
                letterSpacing: "-.045em",
                overflowWrap: "anywhere",
              }}
            >
              {user.name}
            </Typography>
            <Typography
              variant="body2"
              sx={{ color: c.sand, mt: 0.6, overflowWrap: "anywhere" }}
            >
              {user.email}
            </Typography>
          </Box>
          <Box
            sx={{
              zIndex: 1,
              bgcolor: "#FFFFFF0D",
              border: "1px solid #FFFFFF20",
              borderRadius: 2,
              px: 2.5,
              py: 1.5,
              minWidth: 120,
            }}
          >
            <Typography variant="caption" sx={{ color: c.sand }}>
              Age
            </Typography>
            <Typography variant="h5" fontWeight={850}>
              {age === null ? "Not set" : `${age} years`}
            </Typography>
          </Box>
        </Box>
        <Box
          sx={{
            p: { xs: 2, sm: 3 },
            display: "flex",
            flexWrap: "wrap",
            gap: 1.2,
            alignItems: "center",
          }}
        >
          <Button
            component="label"
            disabled={blocked}
            variant="outlined"
            color="secondary"
            size="small"
            startIcon={<Camera size={16} />}
            sx={{ borderRadius: 2 }}
          >
            {" "}
            {reading ? "Reading…" : image ? "Choose another" : "Choose photo"}
            <input
              hidden
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                if (
                  file.size > 600 * 1024 ||
                  !["image/jpeg", "image/png", "image/webp"].includes(file.type)
                ) {
                  feedback.error(
                    "Choose a JPEG, PNG or WebP image of at most 600 KB.",
                  );
                  return;
                }
                setReading(true);
                const reader = new FileReader();
                reader.onload = () => {
                  if (alive.current) {
                    setImage(String(reader.result));
                    setReading(false);
                  }
                };
                reader.onerror = () => {
                  if (alive.current) {
                    setReading(false);
                    feedback.error("Could not read the selected image.");
                  }
                };
                reader.readAsDataURL(file);
              }}
            />
          </Button>
          {image && (
            <>
              <Button
                variant="contained"
                size="small"
                disabled={blocked}
                onClick={async () => {
                  if (
                    await save(
                      { imageData: image },
                      "Your profile photo has been updated.",
                    )
                  )
                    setImage(undefined);
                }}
              >
                Save photo
              </Button>
              <Button
                size="small"
                color="secondary"
                disabled={blocked}
                onClick={() => setImage(undefined)}
              >
                Discard preview
              </Button>
            </>
          )}
          {!image && user.profileImage && (
            <Button
              size="small"
              color="error"
              disabled={blocked}
              startIcon={<Trash2 size={16} />}
              onClick={async () => {
                if (
                  (await confirmModal(
                    "Remove your current profile photo? Your initials will be shown instead.",
                    "Remove profile photo",
                  )) &&
                  alive.current
                )
                  await save(
                    { removeImage: true },
                    "Your profile photo has been removed.",
                  );
              }}
            >
              Remove photo
            </Button>
          )}
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ flex: "1 1 180px" }}
          >
            JPEG, PNG or WebP - max 600 KB
          </Typography>
        </Box>
      </Paper>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0,1fr)",
            md: "minmax(0,1.15fr) minmax(0,1fr)",
          },
          alignItems: "start",
          gap: 2.5,
        }}
      >
        <Paper variant="outlined" sx={panel}>
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Fingerprint size={24} color={c.deep} />
            <SectionHeading
              title="Identity details"
              text="Verified details are protected against editing."
            />
          </Stack>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
              gap: 1.25,
            }}
          >
            <LockedField label="Full name" value={user.name} />
            <LockedField label="Phone number" value={user.phone || "Not set"} />
            <LockedField label="Account role" value={config.label} />
            <LockedField
              label="Member since"
              value={dateTime(user.createdAt) + " IST"}
            />
          </Box>
          <Divider />
          <Box
            component="form"
            noValidate
            onSubmit={handleSubmit(async (values) => {
              const dob = !locked && values.dob ? values.dob : undefined;
              if (
                dob &&
                !(await confirmModal(
                  `Save ${dob} as your date of birth? This is permanent and cannot be edited later.`,
                  "Confirm date of birth",
                ))
              )
                return;
              if (!alive.current) return;
              if (
                await save(
                  { bio: values.bio || "", ...(dob ? { dob } : {}) },
                  "Your personal details have been saved.",
                )
              )
                reset({ bio: values.bio || "", dob: "" });
            })}
            sx={{ display: "grid", gap: 2 }}
          >
            <Stack direction="row" alignItems="center" spacing={1}>
              <CalendarDays size={21} color={c.deep} />
              <Typography fontWeight={800}>Date of birth</Typography>
            </Stack>
            {locked ? (
              <LockedField
                label="Date of birth - permanently saved"
                value={user.dob!.slice(0, 10)}
              />
            ) : (
              <Controller
                control={control}
                name="dob"
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    label="Date of birth"
                    type="date"
                    disabled={blocked}
                    slotProps={{
                      inputLabel: { shrink: true },
                      htmlInput: { max: latestAdultDob() },
                    }}
                    error={!!fieldState.error}
                    helperText={
                      fieldState.error?.message ||
                      "Optional - enter once only - age 18 or above"
                    }
                  />
                )}
              />
            )}
            <Controller
              control={control}
              name="bio"
              render={({ field, fieldState }) => (
                <TextField
                  {...field}
                  label="About me"
                  multiline
                  minRows={4}
                  disabled={blocked}
                  error={!!fieldState.error}
                  helperText={
                    fieldState.error?.message ||
                    `${(field.value || "").length}/500 characters`
                  }
                  slotProps={{ htmlInput: { maxLength: 500 } }}
                />
              )}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={blocked || !isDirty}
              startIcon={<Save size={17} />}
              sx={{ justifySelf: "start", borderRadius: 2.5 }}
            >
              {busy || isSubmitting ? "Saving…" : "Save personal details"}
            </Button>
          </Box>
        </Paper>
        <Box sx={{ display: "grid", gap: 2.5, minWidth: 0 }}>
          <EmailChange user={user} disabled={blocked} />
          <Paper variant="outlined" sx={{ ...panel, bgcolor: c.ivory }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <ShieldCheck size={26} color={c.deep} />
              <Typography fontWeight={850}>Your account, protected.</Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary">
              Only your email, profile photo and bio can be changed. Your date
              of birth can be entered once; your name and phone are locked.
              Email changes require verification.
            </Typography>
          </Paper>
        </Box>
      </Box>
    </Box>
  );
}
export default function AccountProfile({ role }: { role: AccountRole }) {
  const user = useAppSelector((state) => state.auth.user);
  return user && user.role === role ? (
    <ProfileContent key={user.id} user={user} role={role} />
  ) : null;
}
