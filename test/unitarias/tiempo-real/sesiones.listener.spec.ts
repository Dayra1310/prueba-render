import { SesionesListener } from '../../../src/tiempo-real/sesiones.listener';
import { TiempoRealGateway } from '../../../src/tiempo-real/tiempo-real.gateway';
import {
  MotivoCambioAcceso,
  UsuarioAccesoCambiadoEvento,
} from '../../../src/usuario/eventos/usuario-acceso-cambiado.evento';

describe('SesionesListener', () => {
  const gateway = { desconectarUsuario: jest.fn() };
  const listener = new SesionesListener(
    gateway as unknown as TiempoRealGateway,
  );

  beforeEach(() => jest.clearAllMocks());

  it('cierra las conexiones del usuario con el motivo del cambio', () => {
    listener.alCambiarAcceso(
      new UsuarioAccesoCambiadoEvento(4, MotivoCambioAcceso.ROL_CAMBIADO),
    );

    expect(gateway.desconectarUsuario).toHaveBeenCalledWith(
      4,
      MotivoCambioAcceso.ROL_CAMBIADO,
    );
  });

  it('un fallo al desconectar no se propaga', () => {
    gateway.desconectarUsuario.mockImplementation(() => {
      throw new Error('socket caído');
    });

    expect(() =>
      listener.alCambiarAcceso(
        new UsuarioAccesoCambiadoEvento(4, MotivoCambioAcceso.DESACTIVADO),
      ),
    ).not.toThrow();
  });
});
