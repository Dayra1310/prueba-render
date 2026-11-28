import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service';
import { Publico } from './auth/decorators/publico.decorator';

@ApiTags('Estado')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  /** Comprobación pública de que la API está en línea. */
  @Publico()
  @Get()
  getHello(): string {
    return this.appService.getHello();
  }
}
