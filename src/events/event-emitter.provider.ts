import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
@Module({
  imports: [
    EventEmitterModule.forRoot({
      wildcard: true, // cho phép 'audit.*'
      delimiter: '.', // namespace separator
      maxListeners: 20,
      verboseMemoryLeak: true // cảnh báo nếu leak listener
    })
  ],
  exports: [EventEmitterModule]
})
export class EventEmitterProviderModule {}
