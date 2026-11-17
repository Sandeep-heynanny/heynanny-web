"use client";

import { Minus, Plus, X } from "lucide-react";
import Image from "next/image";
import { useEffect, type ReactNode } from "react";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";

import { PriceDetails, TrustChecks } from "@/components/booking/BookingSummary";
import { ServiceSelector } from "@/components/booking/ServiceSelector";
import { FormField, fieldA11y, inputClasses, textareaClasses } from "@/components/ui/FormField";
import { ageGroupsFor, isAgeGroupAllowed } from "@/config/content";
import { MOCK_NANNIES } from "@/config/nannies";
import { defaultCareType, getBookableService, getPlan, isCareTypeAllowed } from "@/config/services";
import {
  BOOKING_WINDOW_DAYS,
  EMPTY_CHILD,
  MAX_CHILDREN,
  START_TIMES,
  type BookingFormValues,
  type BookingInput,
} from "@/lib/booking-schema";
import { addDaysISO, formatRs, formatTime, todayISO } from "@/lib/format";
import { checkFormSections, planParams, track, updateBookingContext } from "@/lib/analytics";
import { priceFor } from "@/lib/pricing";
import type { BookableServiceId } from "@/types/service";

export const BOOKING_FORM_ID = "booking-form";

const selectClasses = `${inputClasses} select-chevron`;

export function useSelectedPlan() {
  const { control } = useFormContext<BookingFormValues, unknown, BookingInput>();
  const [serviceId, planId, couponCode] = useWatch({ control, name: ["serviceId", "planId", "couponCode"] });
  const service = getBookableService(serviceId);
  const plan = getPlan(service, planId);
  return { service, plan, price: plan ? priceFor(service, plan, couponCode) : null };
}

export function BookingForm({ onSubmit }: { onSubmit: (e: React.FormEvent<HTMLFormElement>) => void }) {
  const {
    register,
    control,
    setValue,
    getValues,
    formState: { errors },
  } = useFormContext<BookingFormValues, unknown, BookingInput>();

  const { fields, append, remove } = useFieldArray({ control, name: "children" });
  const [serviceId, planId, careType, preferredNannyId, children] = useWatch({
    control,
    name: ["serviceId", "planId", "careType", "preferredNannyId", "children"],
  });
  const { service, plan, price } = useSelectedPlan();
  const preferredNanny = MOCK_NANNIES.find((n) => n.id === preferredNannyId);
  const today = todayISO();
  // Flexi Care: the chosen plan IS the type of care (Day / Live-In / Japa).
  const careForAge = service?.planIsCareType ? planId : careType;
  const isJapa = serviceId === "japa" || careForAge === "japa";

  // Keep careType in step with services that fix it (Day / Live-In) or derive it from the plan (Flexi).
  useEffect(() => {
    const want = service?.fixedCareType ?? (service?.planIsCareType ? planId : undefined);
    if (want && careType !== want) setValue("careType", want, { shouldDirty: true });
  }, [service, planId, careType, setValue]);

  // If the chosen plan doesn't allow the current care type (e.g. Live-In on a
  // 1-month plan), fall back to the first care type the plan does allow.
  useEffect(() => {
    if (!service?.careTypes || isCareTypeAllowed(service, careType, planId)) return;
    const fallback = service.careTypes.find((c) => isCareTypeAllowed(service, c.id, planId));
    if (fallback) setValue("careType", fallback.id, { shouldDirty: true, shouldValidate: true });
  }, [service, careType, planId, setValue]);

  // Clear a child's age if it isn't offered for the chosen care type (e.g. 2 - 6 months → Day Nanny);
  // when only one age fits (Japa), pick it.
  useEffect(() => {
    const groups = ageGroupsFor(serviceId, careForAge);
    (getValues("children") ?? []).forEach((c, i) => {
      if (!isAgeGroupAllowed(serviceId, c.ageGroup, careForAge)) {
        const only = groups.length === 1 ? groups[0]!.id : "";
        if (c.ageGroup !== only) setValue(`children.${i}.ageGroup`, only, { shouldDirty: true });
      }
    });
  }, [serviceId, careForAge, getValues, setValue]);

  // Analytics: keep the booking context current and log each form section once
  // it becomes complete (no personal data is sent — only which section).
  const [date, name, phone, email, addressLine1, pincode] = useWatch({
    control,
    name: ["date", "name", "phone", "email", "addressLine1", "pincode"],
  });
  useEffect(() => {
    updateBookingContext(planParams(serviceId, planId, careType));
  }, [serviceId, planId, careType]);
  useEffect(() => {
    checkFormSections({ date, children, name, phone, email, addressLine1, pincode });
  }, [date, children, name, phone, email, addressLine1, pincode]);

  const careTypeHint = service?.careTypes
    ?.filter((c) => c.planIds && !isCareTypeAllowed(service, c.id, planId))
    .map((c) => `${c.label} is available on the ${c.planIds!.map((id) => getPlan(service, id)?.label).join(" and ")} plans.`)
    .join(" ");

  const changeService = (id: BookableServiceId) => {
    const next = getBookableService(id);
    track("select_plan", { source: "booking_form", ...planParams(id, next?.plans[0]?.id) });
    setValue("serviceId", id, { shouldDirty: true, shouldValidate: false });
    setValue("planId", next?.plans[0]?.id ?? "", { shouldDirty: true });
    setValue("careType", defaultCareType(next), { shouldDirty: true });
    getValues("children").forEach((c, i) => {
      if (id === "japa") setValue(`children.${i}.ageGroup`, "0-6m", { shouldDirty: true });
      else if (!isAgeGroupAllowed(id, c.ageGroup, defaultCareType(next))) setValue(`children.${i}.ageGroup`, "", { shouldDirty: true });
    });
  };

  const childrenError = errors.children?.root?.message ?? errors.children?.message;

  return (
    <form id={BOOKING_FORM_ID} noValidate onSubmit={onSubmit} className="space-y-7 px-6 pb-8 pt-2">
      <ServiceSelector value={serviceId} onChange={changeService} error={errors.serviceId?.message} />

      {/* Plan / duration — adapts to the selected service */}
      {service && (
        <fieldset aria-describedby={errors.planId ? "plan-error" : undefined}>
          <legend className="mb-2 text-sm font-semibold text-ink">{service.planLabel}</legend>
          <div className="grid gap-2.5">
            {service.plans.map((p) => {
              const checked = p.id === planId;
              return (
                <label
                  key={p.id}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border bg-white px-4 py-3 transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blush ${
                    checked ? "border-plum ring-1 ring-plum" : "border-line hover:border-rose/60"
                  }`}
                >
                  <input
                    type="radio"
                    value={p.id}
                    className="sr-only"
                    {...register("planId", {
                      onChange: () => track("select_plan", { source: "booking_form", ...planParams(serviceId, p.id, careType) }),
                    })}
                  />
                  <span className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className={`grid size-4.5 place-items-center rounded-full border-2 ${checked ? "border-plum" : "border-line"}`}
                    >
                      {checked && <span className="size-2 rounded-full bg-plum" />}
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-plum">{p.label}</span>
                      <span className="block text-xs text-muted">{p.detail}</span>
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-bold text-plum">
                      {formatRs(p.price, false)}
                      {p.priceMax ? ` - ${formatRs(p.priceMax, false)}` : ""}
                    </span>
                    <span className="block text-[0.68rem] text-muted">+ 18% GST</span>
                  </span>
                </label>
              );
            })}
          </div>
          {service.quoteOnly && (
            <label
              className={`mt-3 flex cursor-pointer items-start gap-3 rounded-2xl border bg-blush/40 p-3.5 text-xs leading-relaxed text-plum ${
                errors.priceAck ? "border-red-400" : "border-rose/40"
              }`}
            >
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 accent-plum"
                aria-invalid={Boolean(errors.priceAck)}
                aria-describedby={errors.priceAck ? "price-ack-error" : undefined}
                {...register("priceAck")}
              />
              <span>
                <span className="block font-bold">The price may differ based on distance</span>
                {service.priceNote} I pay the starting price now and understand HeyNanny will confirm any difference for my location with me.
              </span>
            </label>
          )}
          {errors.priceAck && (
            <p id="price-ack-error" role="alert" className="mt-1.5 text-xs font-medium text-red-700">
              {errors.priceAck.message}
            </p>
          )}
          {errors.planId && (
            <p id="plan-error" className="mt-1.5 text-xs font-medium text-red-700">
              {errors.planId.message}
            </p>
          )}
        </fieldset>
      )}

      {service?.careTypes && (
        <ChipGroup
          name="careType"
          legend="Type of care"
          options={service.careTypes.map((c) => ({
            value: c.id,
            label: c.label,
            disabled: !isCareTypeAllowed(service, c.id, planId),
          }))}
          hint={careTypeHint || undefined}
          value={careType ?? ""}
          onChange={(v) => setValue("careType", v, { shouldDirty: true, shouldValidate: true })}
          error={errors.careType?.message}
        />
      )}

      <div className="grid grid-cols-2 gap-3">
        <FormField id="date" label="Start date" error={errors.date?.message}>
          <input
            type="date"
            min={today}
            max={addDaysISO(today, BOOKING_WINDOW_DAYS)}
            suppressHydrationWarning
            className={inputClasses}
            {...fieldA11y("date", errors.date?.message)}
            {...register("date")}
          />
        </FormField>
        <FormField id="startTime" label="Start time" error={errors.startTime?.message}>
          <select className={selectClasses} {...fieldA11y("startTime", errors.startTime?.message)} {...register("startTime")}>
            {START_TIMES.map((t) => (
              <option key={t} value={t}>
                {formatTime(t)}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <Section title="Children">
        <div className="flex items-center justify-between rounded-2xl border border-line bg-white px-4 py-3">
          <p id="children-count-label" className="text-sm font-semibold text-ink">
            Number of children
          </p>
          <div className="flex items-center gap-3" role="group" aria-labelledby="children-count-label">
            <StepperButton label="Remove a child" disabled={fields.length <= 1} onClick={() => remove(fields.length - 1)}>
              <Minus className="size-4" aria-hidden="true" />
            </StepperButton>
            <output aria-live="polite" className="w-5 text-center text-lg font-bold tabular-nums text-plum">
              {fields.length}
            </output>
            <StepperButton
              label="Add a child"
              disabled={fields.length >= MAX_CHILDREN}
              onClick={() => append(isJapa ? { ageGroup: "0-6m" } : EMPTY_CHILD, { shouldFocus: false })}
            >
              <Plus className="size-4" aria-hidden="true" />
            </StepperButton>
          </div>
        </div>
        {childrenError && (
          <p role="alert" className="text-xs font-medium text-red-700">
            {childrenError}
          </p>
        )}
        {fields.map((field, i) => (
          <ChipGroup
            key={field.id}
            name={`child-${i}-age`}
            legend={fields.length > 1 ? `Child ${i + 1} age` : "Child's age"}
            options={ageGroupsFor(serviceId, careForAge).map((g) => ({ value: g.id, label: g.label }))}
            value={children?.[i]?.ageGroup ?? ""}
            onChange={(v) => setValue(`children.${i}.ageGroup`, v, { shouldDirty: true, shouldValidate: true })}
            error={errors.children?.[i]?.ageGroup?.message}
            hint={i === 0 ? (isJapa ? "Japa care is for newborns up to 6 months." : careForAge === "day" ? "Day Nanny is for babies from 3 months. For younger babies, choose Japa Care." : "For babies under 2 months, choose Japa Care.") : undefined}
          />
        ))}
      </Section>

      <Section title="Your details">
        <FormField id="name" label="Your name" error={errors.name?.message}>
          <input type="text" autoComplete="name" placeholder="Full name" className={inputClasses} {...fieldA11y("name", errors.name?.message)} {...register("name")} />
        </FormField>
        <FormField id="phone" label="Phone" error={errors.phone?.message} hint="Your confirmation and invoice arrive on WhatsApp.">
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-base text-muted">+91</span>
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="98765 43210"
              maxLength={14}
              className={`${inputClasses} pl-13`}
              {...fieldA11y("phone", errors.phone?.message, true)}
              {...register("phone")}
            />
          </div>
        </FormField>
        <FormField id="email" label="Email" error={errors.email?.message}>
          <input type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" className={inputClasses} {...fieldA11y("email", errors.email?.message)} {...register("email")} />
        </FormField>
      </Section>

      <Section title="Address">
        <FormField id="addressLine1" label="Address" error={errors.addressLine1?.message}>
          <textarea rows={2} autoComplete="street-address" placeholder="Flat / house no., street, area" className={textareaClasses} {...fieldA11y("addressLine1", errors.addressLine1?.message)} {...register("addressLine1")} />
        </FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField id="city" label="City" error={errors.city?.message}>
            <input type="text" autoComplete="address-level2" className={inputClasses} {...fieldA11y("city", errors.city?.message)} {...register("city")} />
          </FormField>
          <FormField id="pincode" label="Pincode" error={errors.pincode?.message}>
            <input type="text" inputMode="numeric" autoComplete="postal-code" maxLength={6} placeholder="560034" className={inputClasses} {...fieldA11y("pincode", errors.pincode?.message)} {...register("pincode")} />
          </FormField>
        </div>
      </Section>

      <FormField id="notes" label="Additional notes" optional error={errors.notes?.message}>
        <textarea rows={3} placeholder="Any special requirements?" className={textareaClasses} {...fieldA11y("notes", errors.notes?.message)} {...register("notes")} />
      </FormField>

      {preferredNanny && (
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
          <Image src={preferredNanny.photo} alt={`${preferredNanny.name}, your preferred nanny`} width={40} height={40} className="size-10 rounded-full" />
          <p className="flex-1 text-sm text-muted">
            Requested nanny: <span className="font-bold text-plum">{preferredNanny.name}</span>
            <span className="block text-xs">Subject to availability for your dates.</span>
          </p>
          <button
            type="button"
            onClick={() => setValue("preferredNannyId", "", { shouldDirty: true })}
            aria-label={`Remove ${preferredNanny.name} as requested nanny`}
            className="grid size-8 place-items-center rounded-full text-muted hover:bg-blush/60 hover:text-plum focus-visible:outline-2 focus-visible:outline-plum"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <PriceDetails price={price} planLabel={plan?.label} quoteOnly={service?.quoteOnly} />
      <TrustChecks />
    </form>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-rose-deep">{title}</h3>
      {children}
    </section>
  );
}

function ChipGroup({
  name,
  legend,
  options,
  value,
  onChange,
  error,
  hint,
}: {
  name: string;
  legend: string;
  options: { value: string; label: string; disabled?: boolean }[];
  value: string;
  onChange: (v: string) => void;
  error?: string;
  hint?: string;
}) {
  const describedBy = error ? `${name}-error` : hint ? `${name}-hint` : undefined;
  return (
    <fieldset aria-describedby={describedBy}>
      <legend className="mb-2 text-sm font-semibold text-ink">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <label
              key={o.value}
              className={`cursor-pointer rounded-2xl border px-3.5 py-2.5 text-center text-xs font-semibold transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-blush ${
                checked ? "border-plum bg-plum text-milk" : "border-line bg-white text-plum hover:border-rose/60"
              } ${o.disabled ? "cursor-not-allowed opacity-40" : ""} ${error ? "border-red-400" : ""}`}
            >
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={checked}
                disabled={o.disabled}
                onChange={() => onChange(o.value)}
                className="sr-only"
              />
              {o.label}
            </label>
          );
        })}
      </div>
      {error ? (
        <p id={`${name}-error`} className="mt-1.5 text-xs font-medium text-red-700">
          {error}
        </p>
      ) : hint ? (
        <p id={`${name}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </fieldset>
  );
}

function StepperButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-full border border-line text-plum transition hover:bg-blush/60 focus-visible:outline-2 focus-visible:outline-plum disabled:opacity-40 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}
