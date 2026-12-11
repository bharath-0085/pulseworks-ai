import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const maxImageSize = 5 * 1024 * 1024;
const allowedImageTypes = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const taskSchema = z.object({
  title: z.string().trim().min(1, "Enter a task title."),
  description: z.string(),
  status: z.enum(["todo", "in-progress", "done"]),
  owner: z.string().trim().min(1, "Enter a task owner."),
});

const TaskForm = ({ task, onSubmit, onCancel }) => {
  const [selectedImages, setSelectedImages] = useState([]);
  const [imageError, setImageError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: task?.title ?? "",
      description: task?.description ?? "",
      status: task?.status ?? "todo",
      owner: task?.owner ?? "",
    },
  });

  const handleImageChange = (event) => {
    const files = Array.from(event.target.files ?? []);

    if (files.length > 5) {
      setSelectedImages([]);
      setImageError("Select no more than 5 images.");
      event.target.value = "";
      return;
    }

    const invalidFile = files.find(
      (file) => !allowedImageTypes.has(file.type) || file.size > maxImageSize
    );
    if (invalidFile) {
      setSelectedImages([]);
      setImageError(
        invalidFile.size > maxImageSize
          ? "Each image must be 5 MB or smaller."
          : "Choose JPEG, JPG, PNG, or WebP images."
      );
      event.target.value = "";
      return;
    }

    setSelectedImages(files);
    setImageError("");
  };

  return (
    <form
      onSubmit={handleSubmit((values) => {
        if (!imageError) {
          onSubmit({ ...values, images: selectedImages });
        }
      })}
      className="mb-8 rounded-xl border border-border bg-white p-5 shadow-sm"
    >
      <h2 className="mb-4 text-lg font-semibold text-foreground">
        {task ? "Edit task" : "Add a task"}
      </h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-muted">
          Title
          <input
            {...register("title")}
            aria-invalid={Boolean(errors.title)}
            className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
          {errors.title && (
            <span role="alert" className="mt-1 block text-sm text-danger">
              {errors.title.message}
            </span>
          )}
        </label>

        <label className="block text-sm font-medium text-muted">
          Owner
          <input
            {...register("owner")}
            className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </label>

        <label className="block text-sm font-medium text-muted">
          Status
          <select
            {...register("status")}
            className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100"
          >
            <option value="todo">To do</option>
            <option value="in-progress">In progress</option>
            <option value="done">Done</option>
          </select>
        </label>

        <label className="block text-sm font-medium text-muted sm:col-span-2">
          Description
          <textarea
            {...register("description")}
            rows={3}
            className="mt-1 w-full rounded-lg border border-border px-3 py-2 text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </label>

        <label className="block text-sm font-medium text-muted sm:col-span-2">
          Image attachments
          <input
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp"
            multiple
            onChange={handleImageChange}
            className="mt-1 block w-full rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-foreground"
          />
          <span className="mt-1 block text-xs text-muted">
            Up to 5 images, 5 MB each. Existing attachments are kept.
          </span>
          {imageError && (
            <span role="alert" className="mt-1 block text-sm text-danger">
              {imageError}
            </span>
          )}
          {selectedImages.length > 0 && (
            <span className="mt-1 block text-sm text-muted">
              Selected: {selectedImages.map((file) => file.name).join(", ")}
            </span>
          )}
        </label>

        {task?.attachments?.length > 0 && (
          <div className="sm:col-span-2">
            <p className="mb-2 text-sm font-medium text-muted">
              Saved images (replaced after a new upload succeeds)
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {task.attachments.map((attachment) => (
                <a
                  key={attachment.publicId}
                  href={attachment.secureUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="overflow-hidden rounded-lg border border-border"
                >
                  <img
                    src={attachment.secureUrl}
                    alt="Saved task attachment"
                    loading="lazy"
                    className="h-32 w-full object-cover"
                  />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex gap-2">
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition-colors duration-200 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Saving..." : task ? "Save changes" : "Add task"}
        </button>

        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted transition-colors hover:bg-slate-50 hover:text-foreground"
        >
          Cancel
        </button>
      </div>
    </form>
  );
};

export default TaskForm