<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\SecretSantaResource;
use App\Models\Group;
use App\Models\SecretSanta;
use App\Models\User;
use App\Services\SecretSantaService;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/**
 * Los amigos secretos de los grupos. A quién le toca a quién solo lo dice
 * `SecretSantaResource`, y solo a quien regala.
 */
class SecretSantaController extends Controller
{
    public function __construct(private readonly SecretSantaService $santas) {}

    /**
     * Los amigos secretos en que participo o me preguntan si participo, de
     * todos mis grupos: los usan Voy a regalar y Solicitudes.
     */
    public function mine(Request $request): AnonymousResourceCollection
    {
        $yo = $request->user();

        return SecretSantaResource::collection(
            SecretSanta::query()
                ->whereIn('id', $yo->secretSantaParticipations()->select('secret_santa_id'))
                ->whereIn('group_id', $yo->groupMemberships()->accepted()->select('group_id'))
                ->with(['group', 'createdBy'])
                ->withParticipantCounts()
                ->latest()
                ->get()
        );
    }

    /**
     * Los de un grupo, del más nuevo al más viejo, con quiénes participan: la tarjeta del grupo
     * muestra sus fotos.
     */
    public function index(Group $group): AnonymousResourceCollection
    {
        $this->authorize('view', $group);

        return SecretSantaResource::collection(
            $group->secretSantas()
                ->with(['group', 'createdBy', 'participants' => $this->participantsInOrder(...)])
                ->withParticipantCounts()
                ->latest()
                ->get()
        );
    }

    public function store(Request $request, Group $group): JsonResponse
    {
        $this->authorize('administer', $group);

        $santa = $this->santas->create($group, $request->user(), $this->validated($request));

        return $this->respond($santa, 201);
    }

    public function show(SecretSanta $secretSanta): JsonResponse
    {
        $this->authorize('view', $secretSanta);

        return $this->respond($secretSanta);
    }

    public function update(Request $request, SecretSanta $secretSanta): JsonResponse
    {
        $this->authorize('administer', $secretSanta);

        $secretSanta->update($this->validated($request, partial: true));

        return $this->respond($secretSanta);
    }

    public function destroy(SecretSanta $secretSanta): JsonResponse
    {
        $this->authorize('administer', $secretSanta);

        $secretSanta->delete();

        return response()->json(status: 204);
    }

    /**
     * Sortear: desde ahí a cada uno le toca alguien, y ya no se suma nadie.
     */
    public function draw(SecretSanta $secretSanta): JsonResponse
    {
        $this->authorize('administer', $secretSanta);

        $this->santas->draw($secretSanta);

        return $this->respond($secretSanta);
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request, bool $partial = false): array
    {
        $obligatorio = $partial ? 'sometimes' : 'required';

        return $request->validate([
            'name' => [$obligatorio, 'string', 'max:60'],
            'budget' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:100000000'],
            'exchange_date' => ['sometimes', 'nullable', 'date'],
        ], [], [
            'name' => 'nombre',
            'budget' => 'presupuesto',
            'exchange_date' => 'fecha del intercambio',
        ]);
    }

    /**
     * Los que participan primero, y por usuario.
     */
    private function participantsInOrder(HasMany $query): void
    {
        $query->with('user')
            ->orderBy('status')
            ->orderBy(User::select('username')->whereColumn('users.id', 'secret_santa_participants.user_id'));
    }

    /**
     * Con quiénes participan y quiénes no han respondido, los que participan primero.
     */
    private function respond(SecretSanta $santa, int $status = 200): JsonResponse
    {
        $completo = SecretSanta::query()
            ->with([
                'group',
                'createdBy',
                'participants' => $this->participantsInOrder(...),
            ])
            ->withParticipantCounts()
            ->findOrFail($santa->id);

        return response()->json(['data' => SecretSantaResource::make($completo)->resolve(request())], $status);
    }
}
