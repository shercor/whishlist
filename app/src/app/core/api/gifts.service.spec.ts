import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { GiftsService } from './gifts.service';

describe('GiftsService.create', () => {
  let service: GiftsService;
  let backend: HttpTestingController;
  const url = `${environment.apiUrl}/gifts`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(GiftsService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('sin foto manda json y deja fuera los campos vacíos', async () => {
    const done = service.create({
      name: 'Taza',
      category_id: 3,
      description: '',
      url: null,
      reference_price: 8990,
      share_with_catalog: false,
      notes: '',
      priority: 'alta',
      wishlist_ids: [7, 9],
    });

    const request = backend.expectOne(url);
    expect(request.request.body).toEqual({
      name: 'Taza',
      category_id: 3,
      reference_price: 8990,
      share_with_catalog: false,
      priority: 'alta',
      wishlist_ids: [7, 9],
    });
    request.flush({ data: { id: 1 } });
    await done;
  });

  it('con foto manda multipart, con los sí/no como 1 y 0', async () => {
    const image = new File(['x'], 'taza.png', { type: 'image/png' });
    const done = service.create({
      name: 'Taza',
      category_id: 3,
      description: '',
      image,
      share_with_catalog: true,
      priority: 'media',
      wishlist_ids: [7, 9],
    });

    const request = backend.expectOne(url);
    const body = request.request.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('image')).toBeInstanceOf(File);
    expect(body.get('share_with_catalog')).toBe('1');
    expect(body.get('category_id')).toBe('3');
    expect(body.getAll('wishlist_ids[]')).toEqual(['7', '9']);
    expect(body.has('description')).toBe(false);
    request.flush({ data: { id: 1 } });
    await done;
  });
});
