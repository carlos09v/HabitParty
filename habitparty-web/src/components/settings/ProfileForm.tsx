"use client";

import { User as UserIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type FormEvent,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import { updateUserProfileAction } from "@/actions/userActions";
import { useRegisterSettingsDirty } from "@/components/settings/SettingsDirtyContext";
import { SettingsSaveButton } from "@/components/settings/SettingsSaveButton";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { DatePicker } from "@/components/ui/DatePicker";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { GENDER_OPTIONS } from "@/constants/settings";
import { useResolvedUser } from "@/hooks/useResolvedUser";
import { useSyncedSettingsForm } from "@/hooks/useSyncedSettingsForm";
import { useUserStore } from "@/store/userStore";
import type { GenderType, ProfileFormProps } from "@/types/settings";
import type { UpdateUserDTO } from "@/types/user";
import { cn } from "@/utils/cn";
import { getMaxBirthDateString } from "@/utils/date";
import { MIN_USER_AGE, validateBirthDate } from "@/utils/validators";

interface ProfileFormValues extends Record<string, unknown> {
  fullName: string;
  birthDate: string;
  gender: GenderType | undefined;
}

const PROFILE_FORM_COMPARATORS = {
  fullName: (a: string, b: string) => a.trim() === b.trim(),
  birthDate: (a: string, b: string) => (a || "") === (b || ""),
  gender: (a: GenderType | undefined, b: GenderType | undefined) =>
    (a || "") === (b || ""),
};

export function ProfileForm({ initialUser }: ProfileFormProps) {
  const t = useTranslations("settings.profileForm");
  const tGender = useTranslations("settings.profileForm.genderOptions");
  const tValidation = useTranslations("auth.validation");

  const resolvedUser = useResolvedUser(initialUser);
  const userId = resolvedUser?.id;
  const serverFullName = resolvedUser?.fullName ?? "";
  const serverBirthDate = resolvedUser?.birthDate ?? "";
  const serverGender = resolvedUser?.gender;
  const userTimezone = resolvedUser?.timezone;
  const updateUserPartial = useUserStore((s) => s.updateUserPartial);

  const maxBirthDate = useMemo(
    () => getMaxBirthDateString(MIN_USER_AGE, new Date(), userTimezone),
    [userTimezone],
  );

  const persisted = useMemo<ProfileFormValues>(
    () => ({
      fullName: serverFullName,
      birthDate: serverBirthDate,
      gender: serverGender,
    }),
    [serverFullName, serverBirthDate, serverGender],
  );

  const {
    values,
    setValues,
    setField,
    markSaved,
    isDirty: hasChanges,
  } = useSyncedSettingsForm(persisted, {
    resetKey: userId,
    comparators: PROFILE_FORM_COMPARATORS,
  });
  const { fullName, birthDate, gender } = values;
  const [isPending, startTransition] = useTransition();
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [fullNameTouched, setFullNameTouched] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const localizedGenderOptions = useMemo(
    () =>
      GENDER_OPTIONS.map((opt) => ({
        value: opt.value,
        label: tGender(opt.value),
      })),
    [tGender],
  );

  useRegisterSettingsDirty("profile-form", hasChanges);

  const fullNameError =
    (fullNameTouched || hasAttemptedSubmit) && !fullName.trim()
      ? t("nameRequired")
      : fullName.trim().length > 150
        ? t("nameMaxToast")
        : undefined;

  const birthDateValidation = useMemo(
    () =>
      birthDate
        ? validateBirthDate(birthDate, undefined, undefined, userTimezone)
        : { isValid: true },
    [birthDate, userTimezone],
  );

  const birthDateError =
    birthDate && !birthDateValidation.isValid
      ? birthDateValidation.errorKey
        ? tValidation(birthDateValidation.errorKey)
        : birthDateValidation.error
      : undefined;

  const focusField = (fieldId: string) => {
    const el = formRef.current?.querySelector<HTMLElement>(`#${fieldId}`);
    el?.focus();
  };

  const handleDiscard = () => {
    if (isPending) return;
    setValues(persisted);
    setHasAttemptedSubmit(false);
    setFullNameTouched(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isPending) return;
    setHasAttemptedSubmit(true);

    if (!hasChanges) {
      toast.info(t("noChangesToast"));
      return;
    }

    if (!fullName.trim()) {
      toast.error(t("nameRequired"));
      focusField("fullName");
      return;
    }

    if (fullName.trim().length > 150) {
      toast.error(t("nameMaxToast"));
      focusField("fullName");
      return;
    }

    if (birthDate && !birthDateValidation.isValid) {
      toast.error(birthDateError);
      focusField("birthDate");
      return;
    }

    const submitted: ProfileFormValues = { fullName, birthDate, gender };
    const payload: UpdateUserDTO = {
      fullName: fullName.trim(),
      ...(birthDate ? { birthDate } : {}),
      ...(gender ? { gender } : {}),
    };

    startTransition(async () => {
      try {
        const res = await updateUserProfileAction(payload);
        if (res.success) {
          toast.success(t("successToast"));
          setHasAttemptedSubmit(false);
          setFullNameTouched(false);
          const nextFullName =
            res.data?.fullName ?? payload.fullName ?? submitted.fullName.trim();
          const nextBirthDate = res.data?.birthDate ?? payload.birthDate ?? "";
          const nextGender = res.data?.gender ?? payload.gender;
          markSaved(submitted, {
            fullName: nextFullName,
            birthDate: nextBirthDate,
            gender: nextGender,
          });
          if (res.data) {
            updateUserPartial(res.data);
          } else {
            updateUserPartial({
              fullName: payload.fullName,
              birthDate: payload.birthDate,
              gender: payload.gender,
            });
          }
        } else {
          toast.error(res.error || t("errorToast"));
        }
      } catch {
        toast.error(t("errorToast"));
      }
    });
  };

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-5"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* NOME COMPLETO */}
        <div className="md:col-span-2">
          <Input
            id="fullName"
            name="fullName"
            autoComplete="name"
            label={t("fullNameLabel")}
            value={fullName}
            onChange={(e) => setField("fullName", e.target.value)}
            onBlur={() => setFullNameTouched(true)}
            placeholder={t("fullNamePlaceholder")}
            maxLength={150}
            icon={<UserIcon size={18} aria-hidden="true" />}
            error={fullNameError}
            aria-describedby="fullName-counter"
            required
          />
          <span
            id="fullName-counter"
            className="font-mono text-label-g text-neutral-400 tabular-nums mt-1 block text-right"
          >
            {t("charCounter", { current: fullName.length, max: 150 })}
          </span>
        </div>

        {/* DATA DE NASCIMENTO */}
        <div>
          <DatePicker
            id="birthDate"
            name="birthDate"
            label={t("birthdayLabel")}
            value={birthDate}
            onChange={(val) => setField("birthDate", val)}
            placeholder={t("birthdayPlaceholder")}
            maxDate={maxBirthDate}
            allowClear={!serverBirthDate}
            error={birthDateError}
          />
        </div>

        {/* GÊNERO COM SELECT PADRONIZADO DO DESIGN SYSTEM */}
        <div>
          <Select
            id="gender"
            name="gender"
            label={t("genderLabel")}
            placeholder={t("genderPlaceholder")}
            value={gender || ""}
            options={localizedGenderOptions}
            onChange={(val) =>
              setField("gender", (val || "PREFER_NOT_TO_SAY") as GenderType)
            }
          />
        </div>
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3 pt-4 border-t border-neutral-700/70 dark:border-white/[0.09]">
        {hasChanges && (
          <button
            type="button"
            disabled={isPending}
            onClick={handleDiscard}
            className={cn(
              APP_ACTION_SECONDARY,
              "w-full sm:w-auto justify-center px-4 py-2 text-xs sm:text-sm",
            )}
          >
            {t("discardChanges")}
          </button>
        )}
        <SettingsSaveButton
          type="submit"
          label={t("save")}
          savingLabel={t("saving")}
          isPending={isPending}
          disabled={!hasChanges}
          title={!hasChanges ? t("noChangesTitle") : t("save")}
        />
      </div>
    </form>
  );
}
