import { zodResolver } from '@hookform/resolvers/zod'
import { WarningIcon } from '@phosphor-icons/react'
import { useBlocker } from '@tanstack/react-router'
import { useRef } from 'react'
import { Controller, useForm } from 'react-hook-form'

import { ApiError, errorMessage } from '@/api/client'
import { bloodTypeValues, type BloodType, type PatientRead, type PatientUpdate } from '@/api/schema'
import { OptionSelect, type SelectOption } from '@/components/option-select'
import { TagInput } from '@/components/tag-input'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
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
import { todayIsoDate } from '@/lib/format'

import {
  emptyPatientForm,
  patientFormSchema,
  toPayload,
  type PatientFormValues,
} from '../form-schema'
import { STATUS_META, STATUS_ORDER } from '../status'

const STATUS_OPTIONS = STATUS_ORDER.map((status) => ({
  value: status,
  label: STATUS_META[status].label,
}))
const BLOOD_TYPE_OPTIONS: SelectOption<BloodType | ''>[] = [
  { value: '', label: 'Unknown' },
  ...bloodTypeValues.map((bloodType) => ({ value: bloodType, label: bloodType })),
]
const legendClass = 'mb-4 text-base font-bold'

interface PatientFormProps {
  defaultValues?: PatientFormValues
  submitLabel: string
  /** Save the patient. Reject with an `ApiError` to show the failure in the form. */
  onSubmit: (payload: PatientUpdate) => Promise<PatientRead>
  /** Leave the form after a successful save. */
  onSaved: (patient: PatientRead) => void
  /** Leave the form without saving. A form with changes asks first. */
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
  onSaved,
  onCancel,
}: PatientFormProps) {
  const form = useForm<PatientFormValues>({
    resolver: zodResolver(patientFormSchema),
    defaultValues,
    // Validate when the person leaves a field, then on every change once it has an error.
    mode: 'onBlur',
  })
  const { errors, isSubmitting, isDirty } = form.formState

  // Leaving a form with typed changes asks first: a link, Cancel, Back, or
  // closing the tab. A successful save sets `saved`, so it leaves without asking.
  const saved = useRef(false)
  const blocker = useBlocker({
    shouldBlockFn: () => isDirty && !saved.current,
    enableBeforeUnload: () => isDirty && !saved.current,
    withResolver: true,
  })

  async function submit(values: PatientFormValues) {
    try {
      const patient = await onSubmit(toPayload(values))
      saved.current = true
      onSaved(patient)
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
      // Anything else is shown above the buttons: a rule about the record as a
      // whole, being offline, or a server fault. The form keeps what the person
      // typed, so they can fix it or try again.
      const recordErrors =
        error instanceof ApiError ? error.details.map((detail) => detail.message).join(' ') : ''
      form.setError('root', { type: 'server', message: recordErrors || errorMessage(error) })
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
    required = false,
    ...inputProps
  }: { name: FieldName; label: string; required?: boolean } & React.ComponentProps<typeof Input>) {
    return (
      <Field data-invalid={Boolean(errors[name])}>
        <FieldLabel htmlFor={name}>
          {label}
          {required && (
            <span aria-hidden="true" className="-ml-1 text-destructive">
              *
            </span>
          )}
        </FieldLabel>
        <Input
          {...control(name)}
          aria-required={required || undefined}
          {...inputProps}
          {...form.register(name)}
        />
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
        <FieldLegend className={legendClass}>Personal information</FieldLegend>
        <p className="-mt-3 mb-4 text-xs text-muted-foreground">
          <span aria-hidden="true" className="text-destructive">
            *
          </span>{' '}
          Required
        </p>
        <FieldGroup>
          <div className="grid gap-5 sm:grid-cols-2">
            {textField({
              name: 'first_name',
              label: 'First name',
              required: true,
              autoComplete: 'off',
            })}
            {textField({
              name: 'last_name',
              label: 'Last name',
              required: true,
              autoComplete: 'off',
            })}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {textField({
              name: 'date_of_birth',
              label: 'Date of birth',
              required: true,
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
        <FieldLegend className={legendClass}>Medical information</FieldLegend>
        <FieldGroup>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field data-invalid={Boolean(errors.status)}>
              <FieldLabel htmlFor="status">Status</FieldLabel>
              <Controller
                control={form.control}
                name="status"
                render={({ field }) => (
                  <OptionSelect
                    {...control('status')}
                    className="w-full"
                    value={field.value}
                    onValueChange={field.onChange}
                    options={STATUS_OPTIONS}
                  />
                )}
              />
              <FieldError id="status-error" errors={[errors.status]} />
            </Field>
            <Field data-invalid={Boolean(errors.blood_type)}>
              <FieldLabel htmlFor="blood_type">Blood type</FieldLabel>
              <Controller
                control={form.control}
                name="blood_type"
                render={({ field }) => (
                  <OptionSelect
                    {...control('blood_type')}
                    className="w-full"
                    value={field.value}
                    onValueChange={field.onChange}
                    options={BLOOD_TYPE_OPTIONS}
                  />
                )}
              />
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
          <WarningIcon />
          <AlertTitle>The patient wasn't saved</AlertTitle>
          <AlertDescription>{errors.root.message}</AlertDescription>
        </Alert>
      )}

      {/* Stays in view at the bottom of the window, so saving never needs a scroll. */}
      <div className="sticky bottom-0 -mx-4 -mb-4 flex gap-2 rounded-b-lg border-t bg-card px-4 py-3 sm:-mx-6 sm:-mb-6 sm:px-6">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : submitLabel}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>

      <AlertDialog
        open={blocker.status === 'blocked'}
        onOpenChange={(open) => !open && blocker.reset?.()}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard your changes?</AlertDialogTitle>
            <AlertDialogDescription>
              What you typed in this form hasn't been saved. If you leave now, it is lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => blocker.proceed?.()}>
              Discard changes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  )
}
