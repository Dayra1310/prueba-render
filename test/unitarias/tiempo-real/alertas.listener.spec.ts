import { ConfigService } from '@nestjs/config';
import { AlertasListener } from '../../../src/tiempo-real/alertas.listener';
import { TiempoRealGateway } from '../../../src/tiempo-real/tiempo-real.gateway';
import { ConsumoService } from '../../../src/consumo/consumo.service';
import {
  AccionEstadia,
  EstadiaCambiadaEvento,
} from '../../../src/estadia/eventos/estadia-cambiada.evento';
import { ConsumoRegistradoEvento } from '../../../src/consumo/eventos/consumo-registrado.evento';
import { EstadoEstadia } from '../../../src/estadia/enums/estado-estadia.enum';
import { TipoAlerta } from '../../../src/tiempo-real/interfaces/alerta-operativa.interface';
import { Rol } from '../../../src/usuario/enums/rol.enum';

const laura = { id: 7, usuario: 'laura', rol: Rol.RECEPCIONISTA };
const momento = new Date('2026-12-03T15:38:00.000Z');

const eventoEstadia = (accion: AccionEstadia, estado: EstadoEstadia) =>
  new EstadiaCambiadaEvento(
    accion,
    {
      id: 28,
      huespedId: 9,
      estado,
      fechaEntrada: '2026-12-01',
      fechaSalida: '2026-12-04',
    },
    { id: 3, numero: '203' },
    null,
    laura,
    momento,
  );

const eventoConsumo = (precio: number, cantidad: number) =>
  new ConsumoRegistradoEvento(
    {
      id: 40,
      descripcion: 'Spa premium',
      precio,
      cantidad,
      total: precio * cantidad,
    },
    25,
    { id: 1, numero: '101' },
    laura,
    momento,
  );

describe('AlertasListener', () => {
  const gateway = { emitirAlerta: jest.fn() };
  const cuenta = {
    noches: 3,
    consumos: [{}, {}, {}, {}],
    total_acumulado: 850000,
  };
  const consumoService = {
    obtenerCuentaPorEstadia: jest.fn(async () => cuenta),
  };
  const configService = {
    get: jest.fn((_clave: string, porDefecto: number) => porDefecto),
  };

  const listener = new AlertasListener(
    gateway as unknown as TiempoRealGateway,
    consumoService as unknown as ConsumoService,
    configService as unknown as ConfigService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    configService.get.mockImplementation((_clave, porDefecto) => porDefecto);
  });

  it('check-out: alerta con el total facturado de la cuenta final', async () => {
    await listener.alCambiarEstadia(
      eventoEstadia(AccionEstadia.CHECKOUT, EstadoEstadia.FINALIZADA),
    );

    expect(consumoService.obtenerCuentaPorEstadia).toHaveBeenCalledWith(28);
    expect(gateway.emitirAlerta).toHaveBeenCalledWith({
      tipo: TipoAlerta.CHECKOUT,
      estadia_id: 28,
      habitacion: { id: 3, numero: '203' },
      monto: 850000,
      umbral: null,
      detalle: expect.stringContaining('3 noches, 4 consumos'),
      realizado_por: { id: 7, usuario: 'laura' },
      fecha: '2026-12-03T15:38:00.000Z',
    });
  });

  it('cancelación: alerta con la estadía y sus fechas', async () => {
    await listener.alCambiarEstadia(
      eventoEstadia(AccionEstadia.CANCELADA, EstadoEstadia.CANCELADA),
    );

    const [alerta] = gateway.emitirAlerta.mock.calls[0];
    expect(alerta).toMatchObject({
      tipo: TipoAlerta.CANCELACION,
      estadia_id: 28,
      monto: null,
    });
    expect(alerta.detalle).toContain('del 2026-12-01 al 2026-12-04');
  });

  it('las demás acciones de estadía no generan alertas', async () => {
    for (const accion of [
      AccionEstadia.CREADA,
      AccionEstadia.MODIFICADA,
      AccionEstadia.ELIMINADA,
    ]) {
      await listener.alCambiarEstadia(
        eventoEstadia(accion, EstadoEstadia.ACTIVA),
      );
    }

    expect(gateway.emitirAlerta).not.toHaveBeenCalled();
  });

  it('consumo alto: alerta solo si el total supera el umbral', () => {
    listener.alRegistrarConsumo(eventoConsumo(80000, 2)); // 160.000
    listener.alRegistrarConsumo(eventoConsumo(200000, 1)); // igual al umbral
    expect(gateway.emitirAlerta).not.toHaveBeenCalled();

    listener.alRegistrarConsumo(eventoConsumo(250000, 1));
    expect(gateway.emitirAlerta).toHaveBeenCalledTimes(1);
    expect(gateway.emitirAlerta.mock.calls[0][0]).toMatchObject({
      tipo: TipoAlerta.CONSUMO_ALTO,
      estadia_id: 25,
      habitacion: { id: 1, numero: '101' },
      monto: 250000,
      umbral: 200000,
    });
  });

  it('usa el umbral configurado en ALERTA_CONSUMO_UMBRAL', () => {
    configService.get.mockImplementation(() => 100000);

    listener.alRegistrarConsumo(eventoConsumo(80000, 2));

    expect(gateway.emitirAlerta.mock.calls[0][0]).toMatchObject({
      monto: 160000,
      umbral: 100000,
    });
  });

  it('un fallo al alertar no se propaga a la operación ya confirmada', async () => {
    consumoService.obtenerCuentaPorEstadia.mockRejectedValueOnce(
      new Error('sin conexión'),
    );
    gateway.emitirAlerta.mockImplementationOnce(() => {
      throw new Error('socket caído');
    });

    await expect(
      listener.alCambiarEstadia(
        eventoEstadia(AccionEstadia.CHECKOUT, EstadoEstadia.FINALIZADA),
      ),
    ).resolves.toBeUndefined();
    expect(() =>
      listener.alRegistrarConsumo(eventoConsumo(300000, 1)),
    ).not.toThrow();
  });
});
