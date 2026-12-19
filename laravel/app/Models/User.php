<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Enums\FollowStatus;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Laravel\Sanctum\HasApiTokens;

#[Fillable(['name', 'username', 'show_name', 'is_private', 'birthday_month', 'birthday_day', 'avatar_path', 'email', 'password'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'show_name' => 'boolean',
            'is_private' => 'boolean',
            'birthday_month' => 'integer',
            'birthday_day' => 'integer',
            'tastes' => 'array',
            'birthday_reminded_for' => 'date',
            'birthday_celebrated_for' => 'date',
        ];
    }

    /**
     * El cumpleaños como «mm-dd» (sin año), o null si no lo dio. Es como viaja en
     * json, y como llega al guardarlo.
     */
    public function birthday(): ?string
    {
        if ($this->birthday_month === null || $this->birthday_day === null) {
            return null;
        }

        return sprintf('%02d-%02d', $this->birthday_month, $this->birthday_day);
    }

    /**
     * Guarda el cumpleaños desde «mm-dd», o lo borra con null. La validación ya
     * comprobó que el día existe en ese mes (el 29 de febrero vale).
     */
    public function setBirthday(?string $birthday): void
    {
        [$mes, $dia] = $birthday === null ? [null, null] : array_map('intval', explode('-', $birthday));
        $this->birthday_month = $mes;
        $this->birthday_day = $dia;
    }

    /**
     * El próximo cumpleaños desde $hoy, contando hoy, o null si no lo dio. Un 29
     * de febrero se celebra el 28 en los años que no son bisiestos.
     */
    public function nextBirthday(?CarbonInterface $hoy = null): ?CarbonImmutable
    {
        if ($this->birthday_month === null || $this->birthday_day === null) {
            return null;
        }

        $hoy = CarbonImmutable::parse(($hoy ?? today())->toDateString());
        $en = function (int $anio): CarbonImmutable {
            $diasDelMes = CarbonImmutable::create($anio, $this->birthday_month, 1)->daysInMonth;

            return CarbonImmutable::create($anio, $this->birthday_month, min($this->birthday_day, $diasDelMes));
        };

        return $en($hoy->year)->gte($hoy) ? $en($hoy->year) : $en($hoy->year + 1);
    }

    /**
     * Quienes cumplen años entre $desde y $dias días después, ambos incluidos. Un
     * 29 de febrero entra el 28 en los años que no son bisiestos.
     *
     * @param  Builder<User>  $query
     * @return Builder<User>
     */
    public function scopeBirthdayWithin(Builder $query, CarbonInterface $desde, int $dias): Builder
    {
        $desde = CarbonImmutable::parse($desde->toDateString());

        return $query->where(function (Builder $query) use ($desde, $dias) {
            for ($i = 0; $i <= $dias; $i++) {
                $dia = $desde->addDays($i);
                $query->orWhere(fn (Builder $q) => $q->where('birthday_month', $dia->month)->where('birthday_day', $dia->day));

                if ($dia->month === 2 && $dia->day === 28 && ! $dia->isLeapYear()) {
                    $query->orWhere(fn (Builder $q) => $q->where('birthday_month', 2)->where('birthday_day', 29));
                }
            }
        });
    }

    /**
     * Sus categorías favoritas del catálogo, parte de sus gustos.
     */
    public function favoriteCategories(): BelongsToMany
    {
        return $this->belongsToMany(Category::class);
    }

    /**
     * Su gente: a quienes sigue (ya aceptado) y quienes están en sus grupos. Es de
     * quienes le interesan los cumpleaños, y todos le muestran su perfil entero.
     *
     * @return \Illuminate\Support\Collection<int, int>
     */
    public function circleIds(): \Illuminate\Support\Collection
    {
        return $this->following()->pluck('users.id')
            ->merge($this->groupmateLinks()->pluck('user_id'))
            ->unique()
            ->values();
    }

    /**
     * Quienes se enteran de su cumpleaños: los que lo siguen (aceptados) y la gente
     * de sus grupos. Son los que ven su perfil entero, y con él la fecha.
     *
     * @return \Illuminate\Support\Collection<int, int>
     */
    public function audienceIds(): \Illuminate\Support\Collection
    {
        return $this->followers()->pluck('users.id')
            ->merge($this->groupmateLinks()->pluck('user_id'))
            ->unique()
            ->values();
    }

    /**
     * Con qué se le nombra delante de otros.
     *
     * Este método es el único lugar del que debe salir el nombre de una
     * persona hacia afuera. Usar `$user->name` directo se salta la
     * decisión de privacidad y es como se filtra un nombre sin querer.
     */
    public function publicName(): string
    {
        return $this->show_name && $this->name
            ? $this->name
            : $this->handle();
    }

    /**
     * El arroba, siempre. Es lo único que se puede buscar.
     */
    public function handle(): string
    {
        return '@'.$this->username;
    }

    /**
     * La foto de perfil, o null si no puso ninguna.
     */
    public function avatarSrc(): ?string
    {
        return $this->avatar_path
            ? Storage::disk('public')->url($this->avatar_path)
            : null;
    }

    /**
     * Las letras del placeholder cuando no hay foto.
     *
     * Salen de publicName() y no de `name`: si la persona oculta su nombre, sus
     * iniciales reales tampoco deben asomar. En ese caso salen del arroba.
     */
    public function initials(): string
    {
        $base = ltrim($this->publicName(), '@');

        $palabras = preg_split('/[\s_.\-]+/', $base, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $letras = array_map(fn (string $p) => mb_strtoupper(mb_substr($p, 0, 1)), array_slice($palabras, 0, 2));

        return implode('', $letras) ?: '?';
    }

    /**
     * Buscar personas.
     *
     * A propósito solo mira `username` y nunca `name`: si buscara por nombre,
     * la opción de ocultarlo no serviría de nada —bastaría con probar nombres
     * hasta que alguien apareciera—.
     */
    public function scopeSearchByUsername(Builder $query, string $term): Builder
    {
        $limpio = Str::of($term)->trim()->ltrim('@')->lower()
            ->replaceMatches('/[^a-z0-9_]/', '')
            ->toString();

        if ($limpio === '') {
            // Sin término no se lista a todo el mundo: el directorio completo
            // de la plataforma no es algo que deba poder recorrerse.
            return $query->whereRaw('1 = 0');
        }

        return $query->where('username', 'like', $limpio.'%');
    }

    /**
     * Las listas de esta persona que el que mira puede abrir de verdad.
     *
     * Incluye las privadas a las que ya tiene acceso —porque lo invitaron o
     * porque entró con el enlace—. Antes solo devolvía las públicas, y el
     * resultado era absurdo: alguien con el enlace de una lista privada podía
     * abrirla, pero al entrar al perfil de su dueño no la veía y tenía que
     * volver a buscar el enlace para llegar. Si ya puedes abrirla, el perfil
     * no tiene por qué escondértela.
     *
     * Lo que sigue sin aparecer es lo que no puedes abrir: eso no cambió.
     *
     * Filtra con la propia policy en vez de repetir sus reglas en un `where`.
     * Son cuatro caminos con matices —el acceso por enlace no exige seguir al
     * dueño, el invitado sí— y tenerlos escritos en dos lugares es exactamente
     * como se desincronizan. Una persona tiene un puñado de listas, así que
     * preguntar por cada una sale barato.
     */
    public function visibleWishlistsFor(User $viewer): Collection
    {
        return $this->wishlists()
            ->withCount('gifts')
            ->latest()
            ->get()
            ->filter(fn (Wishlist $wishlist) => $viewer->can('view', $wishlist))
            ->values();
    }

    /**
     * Si el perfil se deja mirar entero por esta persona.
     *
     * Es distinto de tener acceso a alguna de sus listas: se puede tener el
     * enlace de una lista sin que el perfil se abra.
     *
     * `WishlistPolicy` pregunta acá para abrir una lista pública, así que esta es
     * la única copia de la regla.
     */
    public function profileIsVisibleTo(User $viewer): bool
    {
        return $viewer->id === $this->id
            || ! $this->is_private
            || $this->isFollowedBy($viewer)
            || $this->sharesGroupWith($viewer);
    }

    // --- Seguidores -------------------------------------------------------

    /**
     * Las filas donde esta persona es la seguida: su gente.
     */
    public function followerLinks(): HasMany
    {
        return $this->hasMany(Follow::class, 'followed_id');
    }

    /**
     * Las filas donde esta persona es la que sigue.
     */
    public function followingLinks(): HasMany
    {
        return $this->hasMany(Follow::class, 'follower_id');
    }

    /**
     * Las personas que siguen a esta, ya aceptadas.
     *
     * Es de donde salen los candidatos a los que se le puede dar una lista
     * privada: el dueño reparte entre gente que ya reconoció.
     */
    public function followers(): BelongsToMany
    {
        return $this->belongsToMany(self::class, 'follows', 'followed_id', 'follower_id')
            ->withPivot('status', 'responded_at')
            ->withTimestamps()
            ->wherePivot('status', FollowStatus::ACCEPTED->label());
    }

    /**
     * A quiénes sigue esta persona, ya aceptadas.
     */
    public function following(): BelongsToMany
    {
        return $this->belongsToMany(self::class, 'follows', 'follower_id', 'followed_id')
            ->withPivot('status', 'responded_at')
            ->withTimestamps()
            ->wherePivot('status', FollowStatus::ACCEPTED->label());
    }

    /**
     * ¿Esta persona es seguida por $otro, con el seguimiento ya aceptado?
     */
    public function isFollowedBy(User $otro): bool
    {
        return $this->followerLinks()
            ->accepted()
            ->where('follower_id', $otro->id)
            ->exists();
    }

    /**
     * La fila de seguimiento de esta persona hacia $otro, en cualquier estado.
     * Sirve para saber si el botón dice «Seguir», «Pendiente» o «Dejar de
     * seguir» sin adivinar.
     */
    public function followTo(User $otro): ?Follow
    {
        return $this->followingLinks()->where('followed_id', $otro->id)->first();
    }

    // --- Grupos -----------------------------------------------------------

    /**
     * Sus grupos y las invitaciones que no ha respondido.
     */
    public function groupMemberships(): HasMany
    {
        return $this->hasMany(GroupMember::class);
    }

    /**
     * Las filas de quienes comparten algún grupo con esta persona, sin ella. Una
     * invitación sin responder no cuenta, de ninguno de los dos lados.
     */
    public function groupmateLinks(): Builder
    {
        return GroupMember::query()
            ->accepted()
            ->whereIn('group_id', $this->groupMemberships()->accepted()->select('group_id'))
            ->whereNot('user_id', $this->id);
    }

    public function sharesGroupWith(User $otro): bool
    {
        return $this->groupmateLinks()->where('user_id', $otro->id)->exists();
    }

    /**
     * Sus amigos secretos y las invitaciones a participar que no ha respondido.
     */
    public function secretSantaParticipations(): HasMany
    {
        return $this->hasMany(SecretSantaParticipant::class);
    }

    /**
     * Un perfil público acepta al instante; uno privado deja pendiente.
     */
    public function followsAreAutoAccepted(): bool
    {
        return ! $this->is_private;
    }

    /**
     * Cuántas cosas esperan mi respuesta: seguimientos, accesos a listas,
     * invitaciones a grupos y amigos secretos en que no he dicho si participo.
     *
     * La app lo muestra en todas las pantallas. Sin este número, una solicitud
     * pendiente solo se descubre entrando a la pantalla a propósito, que es
     * justo lo que no pasa cuando uno no sabe que hay algo esperando.
     */
    public function pendingRequestsCount(): int
    {
        return $this->followerLinks()->pending()->count()
            + WishlistAccess::query()
                ->whereIn('wishlist_id', $this->wishlists()->select('id'))
                ->pending()
                ->count()
            + $this->groupMemberships()->pending()->count()
            + $this->secretSantaParticipations()->pending()->count();
    }

    /**
     * Palabras que no pueden ser un usuario porque chocarían con una ruta:
     * el perfil vive en /u/{username}, pero estas aparecen sueltas en la raíz
     * o son las que usaría alguien para hacerse pasar por el sistema.
     */
    public const USERNAMES_RESERVADOS = [
        'admin', 'administrador', 'root', 'api', 'login', 'logout', 'register',
        'wishlists', 'discover', 'reservations', 'access', 'products', 'users',
        'perfil', 'profile', 'whishlist', 'tinamo', 'starwish', 'soporte', 'ayuda', 'null', 'undefined',
    ];

    /**
     * Las reglas del usuario, en un solo lugar: las comparten el registro y la
     * pantalla de perfil, y si se separan terminan divergiendo.
     */
    public static function usernameRules(?self $ignorar = null): array
    {
        return [
            'required',
            'string',
            'min:3',
            'max:30',
            // Empieza por letra y sigue con letras, números o guion bajo. Sin
            // mayúsculas ni tildes: un usuario tiene que poder dictarse por
            // teléfono sin explicar cómo se escribe.
            'regex:/^[a-z][a-z0-9_]*$/',
            Rule::notIn(self::USERNAMES_RESERVADOS),
            Rule::unique('users', 'username')->ignore($ignorar),
        ];
    }

    /**
     * Lo que esta persona quiere que le regalen, esté o no en alguna lista.
     */
    public function gifts(): HasMany
    {
        return $this->hasMany(Gift::class);
    }

    /**
     * Las listas de deseos propias.
     */
    public function wishlists(): HasMany
    {
        return $this->hasMany(Wishlist::class);
    }

    /**
     * Productos que este usuario dio de alta, sean privados o parte del
     * catálogo público.
     */
    public function createdProducts(): HasMany
    {
        return $this->hasMany(Product::class, 'created_by_user_id');
    }

    /**
     * Solicitudes de acceso que hizo a listas privadas de otros.
     */
    public function accessRequests(): HasMany
    {
        return $this->hasMany(WishlistAccess::class);
    }

    /**
     * Regalos que este usuario reservó para otros.
     *
     * Es "lo que yo voy a regalar", nunca "lo que me van a regalar": las
     * reservas sobre las listas propias no se consultan por acá.
     */
    public function reservations(): HasMany
    {
        return $this->hasMany(Reservation::class);
    }
}
