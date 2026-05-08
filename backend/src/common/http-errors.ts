import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';

export function assertFound<T>(value: T | undefined, message: string): T {
  if (!value) {
    throw new NotFoundException(message);
  }

  return value;
}

export function assertAllowed(condition: boolean, message: string): void {
  if (!condition) {
    throw new ForbiddenException(message);
  }
}

export function assertValid(condition: boolean, message: string): void {
  if (!condition) {
    throw new BadRequestException(message);
  }
}
