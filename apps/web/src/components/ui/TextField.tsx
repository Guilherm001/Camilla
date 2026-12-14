import { useId, useState, type ComponentProps } from 'react';
import { EyeIcon, EyeOffIcon } from './icons';

type TextFieldProps = ComponentProps<'input'> & {
  label: string;
  error?: string;
  hint?: string;
};

/**
 * Campo de formulário com rótulo, dica e mensagem de erro.
 * Funciona direto com o react-hook-form: <TextField {...register('email')} />
 * (no React 19, `ref` é uma prop comum, então o register consegue ligar o input).
 */
export function TextField({ label, error, hint, className = '', ...props }: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-sm font-semibold text-stone-700">
        {label}
      </label>
      <InputBox
        id={id}
        error={error}
        hintId={hint ? hintId : undefined}
        errorId={errorId}
        {...props}
      />
      {hint && !error && (
        <p id={hintId} className="text-xs text-stone-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

type InputBoxProps = ComponentProps<'input'> & {
  error?: string;
  hintId?: string;
  errorId: string;
};

function InputBox({ error, hintId, errorId, type, ...props }: InputBoxProps) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';

  const input = (
    <input
      type={isPassword && showPassword ? 'text' : type}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : hintId}
      // text-base (16px) evita que o iPhone dê zoom ao focar no campo
      className={`h-12 w-full rounded-xl border bg-white px-4 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200 ${
        error ? 'border-red-400' : 'border-stone-300'
      } ${isPassword ? 'pr-12' : ''}`}
      {...props}
    />
  );

  if (!isPassword) return input;

  return (
    <div className="relative">
      {input}
      <button
        type="button"
        onClick={() => setShowPassword((v) => !v)}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-stone-500 hover:text-brand-700"
        aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'}
      >
        {showPassword ? <EyeOffIcon className="size-5" /> : <EyeIcon className="size-5" />}
      </button>
    </div>
  );
}
