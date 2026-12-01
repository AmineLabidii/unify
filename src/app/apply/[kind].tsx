import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AuthScaffold } from '@/components/auth/AuthScaffold';
import { Button } from '@/components/ui/Button';
import { ChoiceList } from '@/components/ui/ChoiceList';
import { Notice } from '@/components/ui/Notice';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import {
  APPLICATION_KINDS,
  ApplicationError,
  useSubmitApplication,
  useUniversities,
  type ApplicationKind,
} from '@/lib/applications';
import { validateEmail } from '@/lib/auth';
import { tx } from '@/i18n/tx';

type Field =
  | 'university'
  | 'organizationName'
  | 'contactName'
  | 'roleTitle'
  | 'contactEmail'
  | 'description'
  | 'proof'
  | 'proofUrl';
type Errors = Partial<Record<Field | 'form', string>>;

/** Application for a club, administration or psychologist account. Reviewed by the Unify team (the owner). */
export default function Apply() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind = APPLICATION_KINDS.find((k) => k === params.kind);
  if (!kind) return <Redirect href="/create-account" />;
  return <ApplicationForm kind={kind} />;
}

function ApplicationForm({ kind }: { kind: ApplicationKind }) {
  const { t } = useTranslation();
  const router = useRouter();
  const universities = useUniversities();
  const submit = useSubmitApplication();

  const [values, setValues] = useState({
    university: null as string | null,
    organizationName: '',
    contactName: '',
    roleTitle: '',
    contactEmail: '',
    description: '',
    proof: '',
    proofUrl: '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const set = (field: Exclude<Field, 'university'>) => (text: string) =>
    setValues((v) => ({ ...v, [field]: text }));

  // With a single university there is nothing to choose.
  const list = universities.data ?? [];
  useEffect(() => {
    if (list.length === 1 && !values.university) {
      setValues((v) => ({ ...v, university: list[0]?.id ?? null }));
    }
  }, [list, values.university]);

  function validate(): Errors {
    const next: Errors = {};
    const required = t('apply.errors.required');
    if (!values.university) next.university = t('apply.errors.university');
    if (values.organizationName.trim().length < 2) next.organizationName = required;
    if (values.contactName.trim().length < 2) next.contactName = required;
    const emailIssue = validateEmail(values.contactEmail);
    if (emailIssue) next.contactEmail = emailIssue === 'email_required' ? required : t('apply.errors.email');
    if (values.description.trim().length < 20) next.description = t('apply.errors.short');
    // A psychologist will see students who share with the care team, so their credentials are
    // required (the database checks it too).
    if (kind === 'psychologist' && values.proof.trim().length < 10) next.proof = t('apply.errors.credentials_required');
    if (values.proofUrl.trim() && !/^https?:\/\//i.test(values.proofUrl.trim())) next.proofUrl = t('apply.errors.link');
    return next;
  }

  async function send() {
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    try {
      const result = await submit.mutateAsync({
        kind,
        universityId: values.university as string,
        organizationName: values.organizationName,
        contactName: values.contactName,
        contactEmail: values.contactEmail,
        roleTitle: values.roleTitle,
        description: values.description,
        proof: values.proof,
        proofUrl: values.proofUrl.trim(),
      });
      const university = list.find((u) => u.id === values.university)?.name ?? '';
      router.replace({
        pathname: '/apply/sent',
        params: {
          id: result.id,
          name: values.contactName.trim().split(/\s+/)[0] ?? '',
          email: values.contactEmail.trim().toLowerCase(),
          university,
        },
      });
    } catch (error) {
      const code = error instanceof ApplicationError ? error.code : 'unknown';
      const message = tx(t, `apply.errors.${code}`);
      if (code === 'staff_email_required') setErrors({ contactEmail: message });
      else if (code === 'club_exists') setErrors({ organizationName: message });
      else if (code === 'credentials_required') setErrors({ proof: message });
      else setErrors({ form: message });
    }
  }

  const copy = (key: string) => tx(t, `apply.${kind}.${key}`);

  return (
    <AuthScaffold back>
      <View className="gap-6 pb-6 pt-4">
        <View className="gap-2">
          <Text variant="title" accessibilityRole="header">
            {copy('title')}
          </Text>
          <Text variant="body" tone="ink-2">
            {copy('intro')}
          </Text>
        </View>

        {errors.form ? <Notice tone="danger">{errors.form}</Notice> : null}

        {universities.isSuccess && list.length === 0 ? (
          <Notice tone="warning">{t('apply.universityNone')}</Notice>
        ) : list.length > 1 ? (
          <ChoiceList
            label={t('apply.university')}
            value={values.university}
            onChange={(id) => setValues((v) => ({ ...v, university: id }))}
            choices={list.map((u) => ({ value: u.id, label: u.name, detail: u.shortName ?? undefined }))}
            error={errors.university}
          />
        ) : list.length === 1 ? (
          <View className="gap-1">
            <Text variant="label">{t('apply.university')}</Text>
            <Text variant="body" tone="ink-2">
              {list[0]?.name}
            </Text>
          </View>
        ) : null}

        <TextField
          label={copy('organization')}
          value={values.organizationName}
          onChangeText={set('organizationName')}
          error={errors.organizationName}
          autoCapitalize="words"
          maxLength={120}
        />
        <TextField
          label={t('apply.name')}
          value={values.contactName}
          onChangeText={set('contactName')}
          error={errors.contactName}
          autoComplete="name"
          textContentType="name"
          autoCapitalize="words"
          maxLength={120}
        />
        <TextField
          label={copy('role')}
          hint={copy('roleHint')}
          value={values.roleTitle}
          onChangeText={set('roleTitle')}
          maxLength={120}
        />
        <TextField
          label={copy('email')}
          hint={copy('emailHint')}
          value={values.contactEmail}
          onChangeText={set('contactEmail')}
          error={errors.contactEmail}
          autoComplete="email"
          textContentType="emailAddress"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={254}
        />
        <TextField
          label={copy('description')}
          hint={copy('descriptionHint')}
          value={values.description}
          onChangeText={set('description')}
          error={errors.description}
          multiline
          maxLength={2000}
        />
        <TextField
          label={copy('proof')}
          hint={copy('proofHint')}
          value={values.proof}
          onChangeText={set('proof')}
          error={errors.proof}
          multiline
          maxLength={2000}
        />
        <TextField
          label={t('apply.link')}
          hint={t('apply.linkHint')}
          value={values.proofUrl}
          onChangeText={set('proofUrl')}
          error={errors.proofUrl}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={500}
        />

        {Object.keys(errors).some((key) => key !== 'form') ? (
          <Notice tone="danger">{t('apply.errors.checkFields')}</Notice>
        ) : null}

        <Button
          label={t('apply.submit')}
          size="lg"
          fullWidth
          loading={submit.isPending}
          disabled={universities.isSuccess && list.length === 0}
          onPress={send}
        />
      </View>
    </AuthScaffold>
  );
}
