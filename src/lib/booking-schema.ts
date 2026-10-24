import { z } from "zod";

import { CHILD_AGE_GROUPS, isAgeGroupAllowed } from "@/config/content";
import { getCouponRate, normalizeCoupon } from "@/config/coupons";
import { defaultCareType, getBookableService, getPlan, isCareTypeAllowed } from "@/config/services";
import { addDaysISO, todayISO } from "@/lib/format";
import type { ChildAgeGroup } from "@/types/booking";
import type { BookableServiceId } from "@/types/service";

/**
 * Booking form schema. Form values stay as strings (what inputs produce)
 * and the schema transforms them into typed output. The same schema can
 * validate the request body server-side, so it must stay browser-agnostic.
 */

export const BOOKING_WINDOW_DAYS = 60;
export const MAX_CHILDREN = 3;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const INDIAN_MOBILE = /^[6-9]\d{9}$/;
const PINCODE = /^[1-9]\d{5}$/;
const AGE_GROUP_IDS = CHILD_AGE_GROUPS.map((g) => g.id) as string[];

const required = (label: string) => z.string().trim().min(1, `${label} is required`);
const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .optional()
    .transform((v) => (v ? v : undefined));

export function createBookingSchema(now: () => Date = () => new Date()) {
  return z
    .object({
      serviceId: z
        .string()
        .refine((v) => Boolean(getBookableService(v)), "Please choose a service")
        .transform((v) => v as BookableServiceId),
      planId: z.string().min(1, "Please choose an option"),
      date: z
        .string()
        .regex(ISO_DATE, "Please choose a start date")
        .refine((v) => v >= todayISO(now()), "Date can't be in the past")
        .refine(
          (v) => v <= addDaysISO(todayISO(now()), BOOKING_WINDOW_DAYS),
          `Bookings open up to ${BOOKING_WINDOW_DAYS} days ahead`,
        ),
      startTime: z.string().regex(TIME, "Please choose a start time"),
      careType: z.string().optional(),

      children: z
        .array(
          z.object({
            ageGroup: z
              .string()
              .refine((v) => AGE_GROUP_IDS.includes(v), "Select an age")
              .transform((v) => v as ChildAgeGroup),
          }),
        )
        .min(1, "Add at least one child")
        .max(MAX_CHILDREN, `Up to ${MAX_CHILDREN} children per booking`),

      name: required("Name").max(80, "Name is too long"),
      phone: z
        .string()
        .transform((v) => v.replace(/[\s-]/g, "").replace(/^(\+91|0)/, ""))
        .pipe(z.string().regex(INDIAN_MOBILE, "Enter a valid 10-digit mobile number"))
        .transform((v) => `+91${v}`),
      email: required("Email").pipe(z.email("Enter a valid email address")),

      addressLine1: required("Address").max(200, "Address is too long"),
      city: required("City").max(60),
      pincode: z.string().trim().regex(PINCODE, "Enter a valid 6-digit pincode"),

      notes: optionalText(500, "Keep notes under 500 characters"),
      preferredNannyId: z.string().optional(),
      /** Optional GPS location the customer chose to share (browser permission). */
      location: z
        .object({
          lat: z.number().min(-90).max(90),
          lng: z.number().min(-180).max(180),
          accuracy: z.number().nonnegative().optional(),
        })
        .optional(),
      /** Flexi Care: customer accepted that the price depends on distance. */
      priceAck: z.boolean().optional(),
      couponCode: z
        .string()
        .optional()
        .transform((v) => normalizeCoupon(v) || undefined)
        .refine((v) => !v || getCouponRate(v) !== null, "This coupon code isn't valid"),
    })
    .superRefine((v, ctx) => {
      const svc = getBookableService(v.serviceId);
      if (svc?.quoteOnly && !v.priceAck) {
        ctx.addIssue({ code: "custom", path: ["priceAck"], message: "Please confirm you understand the price may vary" });
      }
      const service = getBookableService(v.serviceId);
      if (!service) return;

      if (!getPlan(service, v.planId)) {
        ctx.addIssue({ code: "custom", path: ["planId"], message: "Please choose an option" });
      }

      if (service.careTypes) {
        const care = service.careTypes.find((c) => c.id === v.careType);
        if (!care) {
          ctx.addIssue({ code: "custom", path: ["careType"], message: "Please choose a type of care" });
        } else if (!isCareTypeAllowed(service, v.careType, v.planId)) {
          ctx.addIssue({
            code: "custom",
            path: ["careType"],
            message: `${care.label} is available on the ${care.planIds?.map((id) => getPlan(service, id)?.label).join(" and ")} plans`,
          });
        }
      }

      const careForAge = service.planIsCareType ? v.planId : v.careType;
      v.children.forEach((child, i) => {
        if (child.ageGroup && !isAgeGroupAllowed(service.id, child.ageGroup, careForAge)) {
          ctx.addIssue({
            code: "custom",
            path: ["children", i, "ageGroup"],
            message:
              service.id === "japa" || careForAge === "japa"
                ? "Japa care is for newborns (0 - 6 months)"
                : careForAge === "day"
                  ? "Day Nanny is for children from 3 months. For newborns, choose Japa Care."
                  : "Live-In Nanny is for children from 2 months. For newborns, choose Japa Care.",
          });
        }
      });
    });
}

export const bookingSchema = createBookingSchema();

export type BookingFormValues = z.input<typeof bookingSchema>;
export type BookingInput = z.output<typeof bookingSchema>;

export const EMPTY_CHILD: BookingFormValues["children"][number] = { ageGroup: "" };

export function defaultBookingValues(serviceId: BookableServiceId): BookingFormValues {
  const service = getBookableService(serviceId);
  return {
    serviceId,
    planId: service?.plans[0]?.id ?? "",
    date: "",
    startTime: "09:00",
    careType: defaultCareType(service),
    children: [serviceId === "japa" ? { ageGroup: "0-6m" } : EMPTY_CHILD],
    name: "",
    phone: "",
    email: "",
    addressLine1: "",
    city: "Bangalore",
    pincode: "",
    notes: "",
    preferredNannyId: "",
  };
}

/** 07:00 → 20:00 in 30-minute steps. */
export const START_TIMES: readonly string[] = Array.from({ length: 27 }, (_, i) => {
  const minutes = 7 * 60 + i * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});
