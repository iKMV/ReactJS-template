import type React from "react";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { EyeCloseIcon, EyeIcon, UserIcon } from "../../icons";
import Label from "../form/Label";
import Input from "../form/input/InputField";
import Checkbox from "../form/input/Checkbox";
import Button from "../ui/button/Button";
import { setToken } from "../../auth/token";
import { useSystemTitle } from "../../hooks/useSystemTitle";

export default function SignInForm() {
  const [showPassword, setShowPassword] = useState(false);
  const [isChecked, setIsChecked] = useState(false);
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [systemId] = useState("1");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const systemTitle = useSystemTitle();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user,
          pass,
          system_id: systemId,
          remember_me: isChecked,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message || "Login failed");
        return;
      }

      if (typeof data?.token !== "string") {
        setError("Login failed: missing token");
        return;
      }

      setToken(data.token);
      
      // Redirect to request page after successful login
      const from = (location.state as any)?.from?.pathname || '/request';
      navigate(from, { replace: true });
    } catch {
      setError("Network error");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex flex-1 items-center justify-center py-10">
      <div className="w-full max-w-[1400px] px-6 grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-stretch">
        <div className="hidden lg:block relative h-full text-white">
          <div className="absolute bottom-10 left-0 -translate-x-6 lg:bottom-14 lg:left-0 lg:-translate-x-8 xl:bottom-16 xl:left-0 xl:-translate-x-10 2xl:bottom-20 2xl:left-0 2xl:-translate-x-12">
            <div className="h-[80px] w-[80px] mb-6 flex items-center justify-center rounded-md border border-white/60 bg-white/10 backdrop-blur-sm">
              <img src="/images/backgrounds/pph_icon.png" alt="Brand Logo" className="h-20 w-20" />
            </div>
            <h2 className="text-[56px] lg:text-[64px] xl:text-[75px] font-extrabold leading-[1.1] tracking-tight drop-shadow-lg">Hello,</h2>
            <p className="text-[56px] lg:text-[64px] xl:text-[75px] font-extrabold leading-[1.1] tracking-tight drop-shadow-lg">welcome back!</p>
          </div>
        </div>
        <div className="bg-white rounded-[20px] shadow-theme-lg p-8 md:p-10 lg:p-12 w-full ml-auto max-w-[520px] md:max-w-[560px] lg:max-w-[600px] xl:max-w-[620px] min-h-[560px] md:min-h-[640px] lg:min-h-[750px] xl:min-h-[800px] 2xl:min-h-[820px]">
          <img src="/images/backgrounds/pph-logo.png" alt="PPH Logo" className="h-16 w-16 mb-4 rounded-md" />
          <h2 className="mb-6 text-2xl font-extrabold text-gray-800">{systemTitle || "System"}</h2>
          <form onSubmit={handleSubmit}>
            <div className="space-y-6">
              <div>
                <Label>
                  Username <span className="text-error-500">*</span>
                </Label>
                <div className="relative">
                  <Input
                    placeholder="Enter your username"
                    value={user}
                    onChange={(e) => setUser(e.target.value)}
                    className="pr-10"
                  />
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none grid place-items-center h-8 w-8 rounded-md border border-gray-200 bg-gray-50">
                    <UserIcon className="fill-gray-400 size-4" />
                  </span>
                </div>
              </div>
              <div>
                <Label>
                  Password <span className="text-error-500">*</span>
                </Label>
                <div className="relative">
                  <Input
                    className="pr-10"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={pass}
                    onChange={(e) => setPass(e.target.value)}
                  />
                  <span
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute z-30 -translate-y-1/2 cursor-pointer right-2 top-1/2 grid place-items-center h-8 w-8 rounded-md border border-gray-200 bg-gray-50 text-gray-500"
                  >
                    {showPassword ? (
                      <EyeIcon className="fill-gray-500 dark:fill-gray-400 size-5" />
                    ) : (
                      <EyeCloseIcon className="fill-gray-500 dark:fill-gray-400 size-5" />
                    )}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Checkbox checked={isChecked} onChange={setIsChecked} />
                  <span className="block font-normal text-gray-700 text-theme-sm dark:text-gray-400">
                    Keep me Signed In
                  </span>
                </div>
                <Link
                  to="/reset-password"
                  className="text-sm text-brand-500 hover:text-brand-600"
                >
                  Forgot password?
                </Link>
              </div>
              {error && <div className="text-sm text-error-500">{error}</div>}
              <div>
                <Button
                  className="w-full !rounded-full !bg-orange-500 hover:!bg-orange-600"
                  size="sm"
                  disabled={isSubmitting}
                >
                  Sign in
                </Button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
