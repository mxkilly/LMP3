"use client";

/**
 * From Uiverse.io by alexroumi - https://uiverse.io/alexroumi/shy-sloth-91
 * MIT License, Copyright (c) alexroumi (Alexander Roumeliotis)
 *
 * Adapted to this project's conventions: scoped as `btn-shy-sloth`,
 * uses the project's brand tokens, accepts `className` and `onClick`.
 * Keeps the original look, animation and behaviour: a grey button whose
 * dark fill slides in from the left on hover, inverting the text colour.
 */
export function ShySlothButton({
  className = "",
  children,
  onClick,
  disabled,
}: {
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`btn-shy-sloth ${className}`.trim()}
    >
      {children}
    </button>
  );
}

/**
 * From Uiverse.io by nikk7007 - https://uiverse.io/nikk7007/nasty-wasp-56
 * MIT License, Copyright (c) nikk7007 (Nikolas)
 *
 * Adapted to this project's conventions: scoped as `btn-nasty-wasp`,
 * uses brand-green as the accent colour, accepts `className` and `onClick`.
 * Keeps the original skew-fill hover animation.
 */
export function NastyWaspButton({
  className = "",
  children,
  onClick,
  disabled,
}: {
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`btn-nasty-wasp ${className}`.trim()}
    >
      {children}
    </button>
  );
}

/**
 * From Uiverse.io by adamgiebl - https://uiverse.io/adamgiebl/popular-termite-0
 * MIT License, Copyright (c) adamgiebl (Adam Giebl)
 *
 * Adapted to this project's conventions: scoped as `btn-popular-termite`,
 * uses brand-pink as the accent colour, accepts `className` and `onClick`.
 * Keeps the original center-fill hover animation.
 */
export function PopularTermiteButton({
  className = "",
  children,
  onClick,
  disabled,
}: {
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`btn-popular-termite ${className}`.trim()}
    >
      {children}
    </button>
  );
}
