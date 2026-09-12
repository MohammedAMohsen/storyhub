import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button, Field, Input, Skeleton, Textarea } from "@/components/ui";
import { usePrivateProfile } from "@/hooks/useProfile";
import { useUpdateProfile } from "@/hooks/useSettings";
import { SettingsSection } from "./SettingsSection";
import { ImageField } from "./ImageField";
import { GitHubIcon, LinkedInIcon } from "@/components/profile/BrandIcons";
import type { PrivateProfile } from "@/types";

/**
 * Split for the same reason as the account form: fields are initialised from the
 * loaded profile rather than copied into state by an effect, so a refetch can
 * never overwrite half-typed input.
 */
export function ProfileSection() {
  const { data: profile, isLoading } = usePrivateProfile();

  if (isLoading || !profile) return <Skeleton className="h-96 rounded-lg" />;
  // No key: the form mounts once the profile arrives and keeps whatever the
  // reader has typed, which a later refetch must not disturb.
  return <ProfileForm profile={profile} />;
}

function ProfileForm({ profile }: { profile: PrivateProfile }) {
  const { t } = useTranslation();
  const updateProfile = useUpdateProfile();

  const [bio, setBio] = useState(profile.bio ?? "");
  const [location, setLocation] = useState(profile.location ?? "");
  const [birthDate, setBirthDate] = useState(profile.birth_date ?? "");
  const [website, setWebsite] = useState(profile.website ?? "");
  const [github, setGithub] = useState(profile.github ?? "");
  const [linkedin, setLinkedin] = useState(profile.linkedin ?? "");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarCleared, setAvatarCleared] = useState(false);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverCleared, setCoverCleared] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    try {
      await updateProfile.mutateAsync({
        bio,
        location,
        birth_date: birthDate || null,
        website,
        github,
        linkedin,
        avatarFile,
        coverFile,
        // Tracked in state since this form was written, and never sent — which
        // is why removing a picture appeared to work and then changed nothing.
        clearAvatar: avatarCleared,
        clearCover: coverCleared,
      });
      setAvatarFile(null);
      setCoverFile(null);
      setAvatarCleared(false);
      setCoverCleared(false);
      toast.success(t("settings.profileSaved"));
    } catch {
      toast.error(t("error.generic"));
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <SettingsSection
        title={t("settings.profile")}
        hint={t("settings.profileHint")}
        footer={
          <Button type="submit" loading={updateProfile.isPending}>
            {t("common.save")}
          </Button>
        }
      >
        <div className="flex flex-col gap-5">
          <ImageField
            label={t("settings.avatar")}
            shape="avatar"
            currentUrl={profile.avatar}
            file={avatarFile}
            cleared={avatarCleared}
            onSelect={(next) => {
              setAvatarFile(next);
              setAvatarCleared(false);
            }}
            onClear={() => {
              setAvatarFile(null);
              setAvatarCleared(true);
            }}
          />
          <ImageField
            label={t("settings.cover")}
            shape="banner"
            currentUrl={profile.cover}
            file={coverFile}
            cleared={coverCleared}
            onSelect={(next) => {
              setCoverFile(next);
              setCoverCleared(false);
            }}
            onClear={() => {
              setCoverFile(null);
              setCoverCleared(true);
            }}
          />

          <Field label={t("settings.bio")}>
            {(props) => (
              <Textarea
                {...props}
                rows={4}
                dir="auto"
                value={bio}
                placeholder={t("settings.bioPlaceholder")}
                onChange={(e) => setBio(e.target.value)}
              />
            )}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("settings.location")} hint={t("profile.privateHint")}>
              {(props) => (
                <Input {...props} value={location} onChange={(e) => setLocation(e.target.value)} />
              )}
            </Field>
            <Field label={t("settings.birthDate")} hint={t("profile.privateHint")}>
              {(props) => (
                <Input
                  {...props}
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                />
              )}
            </Field>
          </div>

          <Field label={t("settings.website")}>
            {(props) => (
              <Input
                {...props}
                type="url"
                inputMode="url"
                placeholder="https://"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            )}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="GitHub">
              {(props) => (
                <div className="relative">
                  <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-muted">
                    <GitHubIcon />
                  </span>
                  <Input
                    {...props}
                    type="url"
                    className="ps-9"
                    placeholder="https://github.com/…"
                    value={github}
                    onChange={(e) => setGithub(e.target.value)}
                  />
                </div>
              )}
            </Field>
            <Field label="LinkedIn">
              {(props) => (
                <div className="relative">
                  <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-ink-muted">
                    <LinkedInIcon />
                  </span>
                  <Input
                    {...props}
                    type="url"
                    className="ps-9"
                    placeholder="https://linkedin.com/in/…"
                    value={linkedin}
                    onChange={(e) => setLinkedin(e.target.value)}
                  />
                </div>
              )}
            </Field>
          </div>
        </div>
      </SettingsSection>
    </form>
  );
}
