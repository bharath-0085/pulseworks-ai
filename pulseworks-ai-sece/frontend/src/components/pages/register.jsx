import { useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { z } from "zod";

const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  email: z.string().trim().min(1, "Email is required.").email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

const API_URL = "http://localhost:5000/api/auth";

const Register = () => {
  const navigate = useNavigate();
  const [requestError, setRequestError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (formData) => {
    setRequestError("");
    setIsSubmitting(true);

    try {
      const { data } = await axios.post(`${API_URL}/register`, formData);
      navigate("/login", {
        replace: true,
        state: { message: data.message ?? "Account created. Please log in." },
      });
    } catch (error) {
      setRequestError(
        error.response?.data?.message ??
          "Unable to create your account. Check that the API server is running."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-dvh place-items-center bg-app-bg px-4 py-6 font-sans text-foreground">
      <section
        className="w-full max-w-[424px] rounded-2xl border border-border bg-surface px-8 pt-9 pb-[18px] shadow-[0_16px_48px_rgba(30,41,59,0.08)] max-[420px]:px-[22px]"
        aria-labelledby="register-title"
      >
        <h1 className="mb-8 text-center text-[23px] leading-[1.3] font-bold text-foreground" id="register-title">
          PulseWorks AI
        </h1>
        {requestError && (
          <p className="mb-5 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-danger" role="alert">
            {requestError}
          </p>
        )}
        <form className="flex flex-col gap-[26px]" onSubmit={handleSubmit(onSubmit)} noValidate>
          <label className="flex flex-col gap-1 text-sm text-foreground" htmlFor="register-name">
            <span>Name</span>
            <input
              id="register-name"
              type="text"
              placeholder="Your name"
              autoComplete="name"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "register-name-error" : undefined}
              className="h-11 w-full rounded-lg border border-border bg-white px-3 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100 aria-invalid:border-danger"
              {...register("name")}
            />
            {errors.name && (
              <span className="text-[13px] leading-[1.4] text-danger" id="register-name-error" role="alert">
                {errors.name.message}
              </span>
            )}
          </label>
          <label className="flex flex-col gap-1 text-sm text-foreground" htmlFor="register-email">
            <span>Email</span>
            <input
              id="register-email"
              type="email"
              placeholder="name@college.edu"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "register-email-error" : undefined}
              className="h-11 w-full rounded-lg border border-border bg-white px-3 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100 aria-invalid:border-danger"
              {...register("email")}
            />
            {errors.email && (
              <span className="text-[13px] leading-[1.4] text-danger" id="register-email-error" role="alert">
                {errors.email.message}
              </span>
            )}
          </label>
          <label className="flex flex-col gap-1 text-sm text-foreground" htmlFor="register-password">
            <span>Password</span>
            <input
              id="register-password"
              type="password"
              placeholder="**********"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? "register-password-error" : undefined}
              className="h-11 w-full rounded-lg border border-border bg-white px-3 text-sm text-foreground placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100 aria-invalid:border-danger"
              {...register("password")}
            />
            {errors.password && (
              <span className="text-[13px] leading-[1.4] text-danger" id="register-password-error" role="alert">
                {errors.password.message}
              </span>
            )}
          </label>
          <button
            className="-mt-px min-h-[52px] rounded-lg bg-primary text-[15px] font-bold text-white transition-colors duration-150 hover:bg-primary-hover active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-65 motion-reduce:transition-none"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Creating account..." : "Create workspace"}
          </button>
        </form>
        <p className="mt-[31px] mb-0 text-center text-sm leading-6 text-muted">
          Already have a workspace? <Link className="ml-1 font-semibold text-primary no-underline hover:underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary" to="/login">Log in</Link>
        </p>
      </section>
    </main>
  );
};

export default Register;