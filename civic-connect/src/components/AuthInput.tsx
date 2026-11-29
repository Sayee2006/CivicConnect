import React from "react";

interface AuthInputProps {
  label: string;
  type?: string;
  value: string;
  placeholder: string;
  error?: string;
  onChange: (value: string) => void;
  icon: React.ReactNode;
  rightElement?: React.ReactNode;
}

const AuthInput: React.FC<AuthInputProps> = ({
  label,
  type = "text",
  value,
  placeholder,
  error,
  onChange,
  icon,
  rightElement,
}) => {
  return (
    <div className="mb-5">
      <label className="mb-2 block text-sm font-semibold text-[#45697b]">
        {label}
      </label>

      <div
        className={`group flex h-[58px] items-center rounded-2xl border bg-white/90 px-4 transition-all duration-300 ${
          error
            ? "border-red-400"
            : "border-[#d7dfd8] hover:border-[#8ba7a4] focus-within:border-[#45697b] focus-within:shadow-[0_8px_25px_rgba(69,105,123,0.08)]"
        }`}
      >
        <span className="mr-3 flex-shrink-0 text-[#78939d]">
          {icon}
        </span>

        <input
          type={type}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-[#45697b] outline-none placeholder:text-[#a8b7b8]"
        />

        {rightElement}
      </div>

      {error && (
        <p className="mt-2 text-xs font-medium text-red-500">
          ! {error}
        </p>
      )}
    </div>
  );
};

export default AuthInput;