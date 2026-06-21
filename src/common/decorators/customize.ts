import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Expose, ExposeOptions, Transform, TransformFnParams } from 'class-transformer';
import { UserRole } from 'common/enums';
import { IAuditLogDecorator } from 'shared/interfaces';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true); //key:value

export const RESPONSE_MESSAGE = 'response_message';
export const ResponseMessage = (message: string) => SetMetadata(RESPONSE_MESSAGE, message);

export const User = createParamDecorator((data: unknown, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  return request.user;
});

export const IS_PUBLIC_PERMISSION = 'isPublicPermission';
export const SkipCheckPermission = () => SetMetadata(IS_PUBLIC_PERMISSION, true);

export const ExposeId = (options?: ExposeOptions) => (target: object, propertyKey: string) => {
  Transform(({ obj }: TransformFnParams) => obj[propertyKey])(target, propertyKey);
  Expose(options)(target, propertyKey);
};

export const Trim = () => Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export const AuditLog = (data: IAuditLogDecorator) => SetMetadata('audit', data);

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
