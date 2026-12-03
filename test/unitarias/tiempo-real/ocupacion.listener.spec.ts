import { OcupacionListener } from '../../../src/tiempo-real/ocupacion.listener';
import { TiempoRealGateway } from '../../../src/tiempo-real/tiempo-real.gateway';
import { aOcupacionActualizada } from '../../../src/tiempo-real/ocupacion.mapper';
import {
  AccionEstadia,
  EstadiaCambiadaEvento,
} from '../../../src/estadia/eventos/estadia-cambiada.evento';
import { EstadoEstadia } from '../../../src/estadia/enums/estado-estadia.enum';
import { Rol } from '../../../src/usuario/enums/rol.enum';

const evento = new EstadiaCambiadaEvento(
  AccionEstadia.MODIFICADA,
  {
    id: 25,
    huespedId: 9,
    estado: EstadoEstadia.ACTIVA,
    fechaEntrada: '2026-12-10',
    fechaSalida: '2026-12-12',
  },
  { id: 2, numero: '102' },
  { id: 1, numero: '101' },
  { id: 7, usuario: 'recepcion', rol: Rol.RECEPCIONISTA },
  new Date('2026-12-03T15:42:00.000Z'),
);

describe('aOcupacionActualizada', () => {
  it('arma el mensaje público del cambio de ocupación', () => {
    expect(aOcupacionActualizada(evento)).toEqual({
      accion: 'MODIFICADA',
      estadia: {
        id: 25,
        estado: 'ACTIVA',
        fecha_entrada: '2026-12-10',
        fecha_salida: '2026-12-12',
      },
      habitacion: { id: 2, numero: '102' },
      habitacion_anterior: { id: 1, numero: '101' },
      realizado_por: { id: 7, usuario: 'recepcion' },
      fecha: '2026-12-03T15:42:00.000Z',
    });
  });

  it('no expone datos del huésped ni el rol de quien hizo el cambio', () => {
    const texto = JSON.stringify(aOcupacionActualizada(evento));

    expect(texto).not.toContain('huesped');
    expect(texto).not.toContain('RECEPCIONISTA');
  });
});

describe('OcupacionListener', () => {
  const gateway = { emitirOcupacion: jest.fn() };
  const listener = new OcupacionListener(
    gateway as unknown as TiempoRealGateway,
  );

  beforeEach(() => jest.clearAllMocks());

  it('retransmite cada cambio de estadía por el canal en tiempo real', () => {
    listener.alCambiarEstadia(evento);

    expect(gateway.emitirOcupacion).toHaveBeenCalledWith(
      aOcupacionActualizada(evento),
    );
  });

  it('si el envío falla no propaga el error a la operación ya confirmada', () => {
    gateway.emitirOcupacion.mockImplementation(() => {
      throw new Error('socket caído');
    });

    expect(() => listener.alCambiarEstadia(evento)).not.toThrow();
  });
});
