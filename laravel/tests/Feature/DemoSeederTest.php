<?php

namespace Tests\Feature;

use App\Models\Gift;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Los datos de ejemplo se siembran enteros: un cambio en el modelo que los deje
 * atrás recién se notaría el día que alguien instale el proyecto de cero.
 */
class DemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_demo_data_covers_a_gift_in_two_lists_and_one_in_none(): void
    {
        $this->seed();
        // Dos veces: volver a sembrar no repite nada.
        $regalos = Gift::count();
        $this->seed();

        $this->assertSame($regalos, Gift::count());

        $ana = User::where('username', 'ana')->firstOrFail();

        $this->assertSame(1, $ana->gifts()->has('wishlists', '=', 2)->count());
        $this->assertSame(1, $ana->gifts()->doesntHave('wishlists')->count());
    }
}
