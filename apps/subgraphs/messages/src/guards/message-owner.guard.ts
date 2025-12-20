import { CanActivate, ExecutionContext, Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { AuthContext } from '@federation/auth';
import { MessagesService } from '../messages.service';

@Injectable()
export class MessageOwnerGuard implements CanActivate {
  constructor(private messageService: MessagesService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const gqlContext = GqlExecutionContext.create(context);
    const { auth } = gqlContext.getContext<{ auth: AuthContext }>();
    const args = gqlContext.getArgs();
    
    if (!auth || !auth.userId) return false;

    const message = await this.messageService.findById(args.id);
    if (!message) throw new NotFoundException('Message not found');
    
    if (message.author_id !== auth.userId) {
      throw new ForbiddenException('Only the author can modify this message');
    }
    
    return true;
  }
}
