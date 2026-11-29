import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { vi } from 'vitest';

import { ProfileService } from '../services/profile.service';

import { HomePage } from './home.page';

describe('HomePage', () => {
  let component: HomePage;
  let fixture: ComponentFixture<HomePage>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(HomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('explains a missing profile without exposing the HTTP error by default', async () => {
    component.vistaActual = 'perfil';
    const error = new HttpErrorResponse({
      status: 404,
      statusText: 'Not Found',
      url: 'https://example.test/api/users/desconocido',
    });
    vi.spyOn(TestBed.inject(ProfileService), 'getUser').mockRejectedValue(error);
    component.perfilIdInput = 'desconocido';

    await component.cargarPerfil();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.perfilError).toContain('No encontramos el perfil "desconocido"');
    expect(component.perfilErrorTecnico).toBe(error);
    expect(fixture.nativeElement.querySelector('.auth-error-banner')).toBeTruthy();
    expect(fixture.nativeElement.textContent).not.toContain('404 Not Found');

    const detailsButton = fixture.nativeElement.querySelector('.error-details-toggle') as HTMLButtonElement;
    expect(detailsButton).toBeTruthy();
    detailsButton.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.error-details-json')).toBeTruthy();
  });
});
