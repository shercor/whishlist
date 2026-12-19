import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'deseos' },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'registro',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/register/register.page').then((m) => m.RegisterPage),
  },
  {
    // El enlace secreto de una lista. Sin sesión, el guard lo recuerda para después de entrar.
    path: 's/:token',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/shared-link/shared-link.page').then((m) => m.SharedLinkPage),
  },
  {
    path: 'deseos',
    canActivate: [authGuard],
    loadComponent: () => import('./features/gifts/my-gifts.page').then((m) => m.MyGiftsPage),
  },
  {
    path: 'deseos/nuevo',
    canActivate: [authGuard],
    loadComponent: () => import('./features/gifts/gift-form.page').then((m) => m.GiftFormPage),
  },
  // Mis deseos se llamó Mis deseos (/regalos). Las direcciones viejas, también las guardadas en
  // avisos, siguen llevando ahí, con su ?ver= (un redirect conserva la consulta).
  { path: 'regalos', pathMatch: 'full', redirectTo: 'deseos' },
  { path: 'regalos/nuevo', redirectTo: 'deseos/nuevo' },
  // Mis listas es una pestaña de Mis deseos; antes era una pantalla con esta dirección.
  { path: 'listas', pathMatch: 'full', redirectTo: '/deseos?ver=listas' },
  {
    path: 'listas/nueva',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/wishlists/wishlist-form.page').then((m) => m.WishlistFormPage),
  },
  {
    path: 'listas/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./features/wishlists/wishlist.page').then((m) => m.WishlistPage),
  },
  {
    // La misma pantalla para una lista ajena, con otra ruta: es de Regalar, no de Mis deseos.
    path: 'regalar/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./features/wishlists/wishlist.page').then((m) => m.WishlistPage),
  },
  {
    path: 'listas/:id/editar',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/wishlists/wishlist-form.page').then((m) => m.WishlistFormPage),
  },
  {
    // La misma pantalla de agregar, con esta lista ya elegida.
    path: 'listas/:id/regalos/nuevo',
    canActivate: [authGuard],
    loadComponent: () => import('./features/gifts/gift-form.page').then((m) => m.GiftFormPage),
  },
  {
    // Regalar: lo que llevas reservado, arriba y resumido, y a quién regalarle (las listas de otros).
    path: 'regalar',
    canActivate: [authGuard],
    loadComponent: () => import('./features/discover/discover.page').then((m) => m.DiscoverPage),
  },
  // Descubrir y Voy a regalar eran dos secciones; ahora Descubrir es Regalar, y lo reservado se
  // ve entero en /reservas, que se abre desde Regalar.
  { path: 'descubrir', redirectTo: 'regalar' },
  // Buscar personas vive dentro de Amigos, que antes se llamó Gente (/mi-gente). Las direcciones
  // viejas siguen llevando ahí: /mi-gente, con su ?ver= (un redirect conserva la consulta).
  { path: 'personas', redirectTo: '/amigos?ver=buscar' },
  { path: 'mi-gente', redirectTo: 'amigos' },
  {
    path: 'u/:username',
    canActivate: [authGuard],
    loadComponent: () => import('./features/people/profile.page').then((m) => m.ProfilePage),
  },
  {
    // Lo que vas a regalar, entero: una pantalla de más adentro de Regalar.
    path: 'reservas',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/reservations/reservations.page').then((m) => m.ReservationsPage),
  },
  {
    path: 'listas/:id/acceso',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/access/wishlist-access.page').then((m) => m.WishlistAccessPage),
  },
  {
    path: 'amigos',
    canActivate: [authGuard],
    loadComponent: () => import('./features/follows/follows.page').then((m) => m.FollowsPage),
  },
  // Mis grupos es una pestaña de Amigos.
  { path: 'grupos', pathMatch: 'full', redirectTo: '/amigos?ver=grupos' },
  {
    path: 'grupos/nuevo',
    canActivate: [authGuard],
    loadComponent: () => import('./features/groups/group-form.page').then((m) => m.GroupFormPage),
  },
  {
    path: 'grupos/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./features/groups/group.page').then((m) => m.GroupPage),
  },
  {
    path: 'grupos/:id/editar',
    canActivate: [authGuard],
    loadComponent: () => import('./features/groups/group-form.page').then((m) => m.GroupFormPage),
  },
  {
    path: 'grupos/:id/invitar',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/groups/group-invite.page').then((m) => m.GroupInvitePage),
  },
  {
    path: 'grupos/:id/amigo-secreto/nuevo',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/secret-santa/secret-santa-form.page').then((m) => m.SecretSantaFormPage),
  },
  {
    path: 'grupos/:id/amigo-secreto/:santa',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/secret-santa/secret-santa.page').then((m) => m.SecretSantaPage),
  },
  {
    path: 'grupos/:id/amigo-secreto/:santa/editar',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/secret-santa/secret-santa-form.page').then((m) => m.SecretSantaFormPage),
  },
  {
    // El enlace para unirse a un grupo. Sin sesión, el guard lo recuerda para después de entrar.
    path: 'g/:token',
    canActivate: [authGuard],
    loadComponent: () => import('./features/groups/group-link.page').then((m) => m.GroupLinkPage),
  },
  // Solicitudes es una pestaña de Notificaciones; antes era una pantalla con esta dirección.
  { path: 'solicitudes', redirectTo: '/avisos?ver=solicitudes' },
  {
    path: 'avisos',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/notifications/notifications.page').then((m) => m.NotificationsPage),
  },
  {
    path: 'perfil/gustos',
    canActivate: [authGuard],
    loadComponent: () => import('./features/profile/tastes.page').then((m) => m.TastesPage),
  },
  {
    path: 'perfil',
    canActivate: [authGuard],
    loadComponent: () => import('./features/profile/my-profile.page').then((m) => m.MyProfilePage),
  },
  {
    path: '**',
    loadComponent: () => import('./features/not-found/not-found.page').then((m) => m.NotFoundPage),
  },
];
