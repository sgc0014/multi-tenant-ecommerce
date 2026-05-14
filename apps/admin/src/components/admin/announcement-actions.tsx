"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button, Input, Label, Switch } from "@saas/ui";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";

const formSchema = z.object({
  message: z.string().min(1).max(500),
  linkUrl: z.string().url().optional().or(z.literal("")),
  linkText: z.string().max(100).optional(),
  bgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#000000"),
  textColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#ffffff"),
  isActive: z.boolean().default(true),
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface Props {
  mode: "create" | "delete";
  announcementId?: string;
}

export default function AnnouncementActions({ mode, announcementId }: Props) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      message: "",
      bgColor: "#000000",
      textColor: "#ffffff",
      isActive: true,
    },
  });

  const createMutation = trpc.store.createAnnouncement.useMutation({
    onSuccess: () => {
      toast.success("Announcement created");
      setOpen(false);
      reset();
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = trpc.store.deleteAnnouncement.useMutation({
    onSuccess: () => {
      toast.success("Announcement deleted");
      router.refresh();
    },
    onError: (err) => toast.error(err.message),
  });

  const onSubmit = (values: FormValues) => {
    createMutation.mutate({
      message: values.message,
      linkUrl: values.linkUrl || undefined,
      linkText: values.linkText || undefined,
      bgColor: values.bgColor,
      textColor: values.textColor,
      isActive: values.isActive,
      startsAt: values.startsAt || undefined,
      endsAt: values.endsAt || undefined,
    });
  };

  if (mode === "delete") {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="text-destructive hover:text-destructive"
        onClick={() => {
          if (announcementId && confirm("Delete this announcement?")) {
            deleteMutation.mutate({ id: announcementId });
          }
        }}
        disabled={deleteMutation.isPending}
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    );
  }

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4 mr-1" /> New Announcement
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-background rounded-xl border shadow-xl w-full max-w-md p-6 space-y-4">
            <h2 className="text-lg font-semibold">New Announcement</h2>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Message *</Label>
                <Input
                  {...register("message")}
                  placeholder="Free shipping on orders over $50!"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Link URL</Label>
                  <Input {...register("linkUrl")} placeholder="https://..." type="url" />
                </div>
                <div className="space-y-1.5">
                  <Label>Link Text</Label>
                  <Input {...register("linkText")} placeholder="Shop now" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Background Color</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={watch("bgColor")}
                      onChange={(e) => setValue("bgColor", e.target.value)}
                      className="h-9 w-12 rounded border cursor-pointer"
                    />
                    <Input {...register("bgColor")} className="font-mono text-xs" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Text Color</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={watch("textColor")}
                      onChange={(e) => setValue("textColor", e.target.value)}
                      className="h-9 w-12 rounded border cursor-pointer"
                    />
                    <Input {...register("textColor")} className="font-mono text-xs" />
                  </div>
                </div>
              </div>

              {/* Preview */}
              <div
                className="rounded-lg py-2 px-4 text-sm text-center font-medium"
                style={{
                  backgroundColor: watch("bgColor"),
                  color: watch("textColor"),
                }}
              >
                {watch("message") || "Preview text"}
                {watch("linkText") && (
                  <span className="ml-2 underline">{watch("linkText")}</span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Starts At</Label>
                  <Input type="datetime-local" {...register("startsAt")} />
                </div>
                <div className="space-y-1.5">
                  <Label>Ends At</Label>
                  <Input type="datetime-local" {...register("endsAt")} />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Switch
                  id="isActive"
                  checked={watch("isActive")}
                  onCheckedChange={(v) => setValue("isActive", v)}
                />
                <Label htmlFor="isActive">Active immediately</Label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => { setOpen(false); reset(); }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting || createMutation.isPending}
                  loading={createMutation.isPending}
                >
                  Create
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
