// google-oauth.guard.ts
import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class GoogleOAuthGuard extends AuthGuard('google') {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const result = await (super.canActivate(context) as Promise<boolean>).catch(() => false);
    return result;
  }

  // Override này quan trọng — mặc định nó throw UnauthorizedException khi user=false
  handleRequest(err: any, user: any, info: any, context: ExecutionContext) {
    // KHÔNG throw — trả về user dù là false/null
    // req.user sẽ là false → controller check if (!account) sẽ bắt được
    return user || null;
  }
}
