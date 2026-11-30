import { zodResolver } from '@hookform/resolvers/zod'
import { TriangleAlertIcon } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'

import { ApiError, errorMessage } from '@/api/client'
import { bloodTypeValues, type PatientUpdate } from '@/api/schema'
import { TagInput } from '@/components/tag-input'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { todayIsoDate } from '@/lib/format'

import {
  emptyPatientForm,
  patientFormSchema,
  toPayload,
  type PatientFormValues,
} from '../form-schema'
import { STATUS_META, STATUS_ORDER } from '../status'

interface PatientFormProps {
  defaultValues?: PatientFormValues
  submitLabel: string
  /** Save the patient. Reject with an `ApiError` to show the failure in the form. */
  onSubmit: (payload: PatientUpdate) => Promise<unknown>
  onCancel: () => void
}

type FieldName = keyof PatientFormValues

function isFieldName(name: string): name is FieldName {
  return name in emptyPatientForm
}

export function PatientForm({
  defaultValues = emptyPatientForm,
  submitLabel,
  onSubmit,
  onCancel,
}: PatientFormProps) {
  const form = useForm<PatientFormValues>({
    resolver: zodResolver(patientFormSchema),
    defaultValues,
    // Validate when the person leaves a field, then on every change once it has an error.
    mode: 'onBlur',
  })
  const { errors, isSubmitting } = form.formState

  async function submit(values: PatientFormValues) {
    try {
      await onSubmit(toPayload(values))
    } catch (error) {
      // Put each server-side validation error on the field that caused it.
      const fieldErrors =
        error instanceof ApiError && error.code === 'VALIDATION_ERROR'
          ? error.details.filter((detail) => isFieldName(detail.field.split('.')[0] ?? ''))
          : []

      if (fieldErrors.length > 0) {
        fieldErrors.forEach((detail, index) => {
          form.setError(
            detail.field.split('.')[0] as FieldName,
            { type: 'server', message: detail.message },
            { shouldFocus: index === 0 },
          )
        })
        return
      }
      // Anything else (offline, a server fault) is shown above the buttons. The
      // form keeps what the person typed, so they can try again.
      form.setError('root', { type: 'server', message: errorMessage(error) })
    }
  }

  /** Props that connect an input to its label, error and invalid state. */
  function control(name: FieldName) {
    const hasError = Boolean(errors[name])
    return {
      id: name,
      'aria-invalid': hasError || undefined,
      'aria-describedby': hasError ? `${name}-error` : undefined,
    }
  }

  // A render helper, called as a function. Declaring it as a component here would
  // remount every input on each render and drop focus.
  function textField({
    name,
    label,
    ...inputProps
  }: { name: FieldName; label: string } & React.ComponentProps<typeof Input>) {
    return (
      <Field data-invalid={Boolean(errors[name])}>
        <FieldLabel htmlFor={name}>{label}</FieldLabel>
        <Input {...control(name)} {...inputProps} {...form.register(name)} />
        <FieldError id={`${name}-error`} errors={[errors[name]]} />
      </Field>
    )
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        form.clearErrors('root')
        void form.handleSubmit(submit)(event)
      }}
      className="flex flex-col gap-8"
    >
      <FieldSet>
        <FieldLegend>Personal information</FieldLegend>
        <FieldGroup>
          <div className="grid gap-5 sm:grid-cols-2">
            {textField({ name: 'first_name', label: 'First name', autoComplete: 'off' })}
            {textField({ name: 'last_name', label: 'Last name', autoComplete: 'off' })}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {textField({
              name: 'date_of_birth',
              label: 'Date of birth',
              type: 'date',
              max: todayIsoDate(),
            })}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {textField({ name: 'email', label: 'Email', type: 'email', autoComplete: 'off' })}
            {textField({ name: 'phone', label: 'Phone', type: 'tel', autoComplete: 'off' })}
          </div>
          {textField({ name: 'address_line1', label: 'Address', autoComplete: 'off' })}
          {textField({
            name: 'address_line2',
            label: 'Apartment, suite or unit',
            autoComplete: 'off',
          })}
          <div className="grid gap-5 sm:grid-cols-[2fr_1fr_1fr]">
            {textField({ name: 'city', label: 'City', autoComplete: 'off' })}
            {textField({ name: 'state', label: 'State', autoComplete: 'off' })}
            {textField({ name: 'postal_code', label: 'ZIP code', autoComplete: 'off' })}
          </div>
        </FieldGroup>
      </FieldSet>

      <FieldSet>
        <FieldLegend>Medical information</FieldLegend>
        <FieldGroup>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field data-invalid={Boolean(errors.status)}>
              <FieldLabel htmlFor="status">Status</FieldLabel>
              <NativeSelect className="w-full" {...control('status')} {...form.register('status')}>
                {STATUS_ORDER.map((status) => (
                  <NativeSelectOption key={status} value={status}>
                    {STATUS_META[status].label}: {STATUS_META[status].description.toLowerCase()}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <FieldError id="status-error" errors={[errors.status]} />
            </Field>
            <Field data-invalid={Boolean(errors.blood_type)}>
              <FieldLabel htmlFor="blood_type">Blood type</FieldLabel>
              <NativeSelect
                className="w-full"
                {...control('blood_type')}
                {...form.register('blood_type')}
              >
                <NativeSelectOption value="">Unknown</NativeSelectOption>
                {bloodTypeValues.map((bloodType) => (
                  <NativeSelectOption key={bloodType} value={bloodType}>
                    {bloodType}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <FieldError id="blood_type-error" errors={[errors.blood_type]} />
            </Field>
            {textField({
              name: 'last_visit',
              label: 'Last visit',
              type: 'date',
              max: todayIsoDate(),
            })}
          </div>

          <Field data-invalid={Boolean(errors.allergies)}>
            <FieldLabel htmlFor="allergies">Allergies</FieldLabel>
            <Controller
              control={form.control}
              name="allergies"
              render={({ field }) => (
                <TagInput
                  {...control('allergies')}
                  value={field.value}
                  onChange={field.onChange}
                  itemLabel="allergies"
                  placeholder="Type an allergy, then press Enter"
                />
              )}
            />
            <FieldDescription>Leave empty if the patient has no known allergies.</FieldDescription>
            <FieldError id="allergies-error" errors={[errors.allergies]} />
          </Field>

          <Field data-invalid={Boolean(errors.conditions)}>
            <FieldLabel htmlFor="conditions">Conditions</FieldLabel>
            <Controller
              control={form.control}
              name="conditions"
              render={({ field }) => (
                <TagInput
                  {...control('conditions')}
                  value={field.value}
                  onChange={field.onChange}
                  itemLabel="conditions"
                  placeholder="Type a condition, then press Enter"
                />
              )}
            />
            <FieldError id="conditions-error" errors={[errors.conditions]} />
          </Field>
        </FieldGroup>
      </FieldSet>

      {errors.root && (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>The patient wasn't saved</AlertTitle>
          <AlertDescription>{errors.root.message}</AlertDescription>
        </Alert>
      )}

      <div className="flex gap-2">
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : submitLabel}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
