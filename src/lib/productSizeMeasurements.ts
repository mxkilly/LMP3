import { z } from "zod";

export const MAX_PRODUCT_SIZE_MEASUREMENTS = 100;

const optionalMeasurement = z.number().positive().max(500).optional().nullable();

export const sizeMeasurementSchema = z.object({
  sizeLabel: z.string().trim().min(1).max(40),
  chestCm: optionalMeasurement,
  bustCm: optionalMeasurement,
  underbustCm: optionalMeasurement,
  waistCm: optionalMeasurement,
  hipsCm: optionalMeasurement,
  garmentLengthCm: optionalMeasurement,
  inseamCm: optionalMeasurement,
}).refine((row) => [row.chestCm, row.bustCm, row.underbustCm, row.waistCm, row.hipsCm, row.garmentLengthCm, row.inseamCm].some((value) => value != null), {
  message: "Each size measurement row needs at least one measurement.",
});

export const sizeMeasurementsSchema = z.array(sizeMeasurementSchema).max(MAX_PRODUCT_SIZE_MEASUREMENTS).superRefine((rows, context) => {
  const labels = new Set<string>();
  rows.forEach((row, index) => {
    const label = row.sizeLabel.toLowerCase();
    if (labels.has(label)) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: [index, "sizeLabel"], message: "Duplicate size measurement label." });
    }
    labels.add(label);
  });
});
