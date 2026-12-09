<?php

namespace App\Enums;

/**
 * Si alguien invitado a un amigo secreto ya dijo que participa.
 */
enum ParticipantStatus
{
    case PENDING;
    case ACCEPTED;

    /**
     * Valor que se guarda en la base y que sale en la API.
     */
    public function label(): string
    {
        return match ($this) {
            self::PENDING => 'pendiente',
            self::ACCEPTED => 'aceptado',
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

        throw new \ValueError("Estado de participante no válido: {$label}");
    }
}
