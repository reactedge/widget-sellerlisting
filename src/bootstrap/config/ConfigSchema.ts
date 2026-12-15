import {z} from "zod";

export const WidgetConfigSchema = z.strictObject({
    data: z.object({
        title: z.string().trim().min(1),
        theme: z.enum(["default", "vertical"]).optional(),
    }),
});

export type WidgetConfig = z.infer<typeof WidgetConfigSchema>;

export function parseConfig(input: unknown) {
    return WidgetConfigSchema.parse(input);
}
