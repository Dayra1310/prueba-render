import { WsException } from '@nestjs/websockets';
import { crearPipeValidacionWs } from '../../../src/common/validacion/validacion';
import { UnirseSalaDto } from '../../../src/tiempo-real/dto/unirse-sala.dto';

describe('validación de mensajes WebSocket', () => {
  const pipe = crearPipeValidacionWs();
  const validar = (cuerpo: Record<string, unknown>) =>
    pipe.transform(cuerpo, { type: 'body', metatype: UnirseSalaDto });

  it('acepta un mensaje válido', async () => {
    await expect(validar({ sala: 'rol:ADMIN' })).resolves.toEqual({
      sala: 'rol:ADMIN',
    });
  });

  it('responde { status, message } con los mensajes en español', async () => {
    const error = await validar({ sala: '', extra: 1 }).catch(
      (e: unknown) => e,
    );

    expect(error).toBeInstanceOf(WsException);
    expect((error as WsException).getError()).toEqual({
      status: 'error',
      message: expect.arrayContaining([
        'sala no puede estar vacío',
        'la propiedad extra no está permitida',
      ]),
    });
  });
});
