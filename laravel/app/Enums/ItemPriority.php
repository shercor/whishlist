<?php

namespace App\Enums;

enum ItemPriority
{
    case LOW;
    case MEDIUM;
    case HIGH;

    /**
     * Valor que se guarda en la base y que sale en la API. Cambiar estas cadenas
     * invalida las filas ya guardadas.
     */
    public function label(): string
    {
        return match ($this) {
            self::LOW => 'baja',
            self::MEDIUM => 'media',
            self::HIGH => 'alta',
        };
    }

    public static function labels(): array
    {
        return array_map(fn (self $case) => $case->label(), self::cases());
    }

    public static function fromLabel(string $label): self
    {
        foreach (self::cases() as $case) {
            if ($case->label() === $label) {
                return $case;
            }
        }

        throw new \ValueError("Prioridad no válida: {$label}");
    }
}
