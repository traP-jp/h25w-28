
import { MessagesService } from './messages.service';
import { ChannelsService } from './channels.service';

jest.mock('uuid', () => ({
  v4: () => 'test-uuid-v4'
}));
jest.mock('@federation/s3', () => ({
  generateUploadUrl: jest.fn()
}));
jest.mock('@federation/image-processing', () => ({
  processImage: jest.fn(),
  extractAndHashLocation: jest.fn()
}));

// Mock everything manually to avoid complex DI setup in this environment
const mockDb = {
  insertInto: jest.fn().mockReturnThis(),
  values: jest.fn().mockReturnThis(),
  execute: jest.fn(),
  selectFrom: jest.fn().mockReturnThis(),
  selectAll: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(), // Added select
  where: jest.fn().mockReturnThis(),
  executeTakeFirst: jest.fn(),
  transaction: jest.fn().mockReturnValue({ execute: (cb: any) => cb(mockDb) }),
  updateTable: jest.fn().mockReturnThis(),
  set: jest.fn().mockReturnThis(),
  deleteFrom: jest.fn().mockReturnThis(),
  fn: { count: jest.fn().mockReturnValue({ as: jest.fn() }) }
};

const mockS3 = {
  send: jest.fn()
};

const mockChannelsService = {
  findById: jest.fn()
};

describe('MessagesService Mutation', () => {
  let service: MessagesService;

  beforeEach(() => {
    // Manually instantiate since we are unit testing logic
    service = new MessagesService(mockDb as any, mockS3 as any, mockChannelsService as any);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('postMessage', () => {
    it('should create a message', async () => {
      mockChannelsService.findById.mockResolvedValue({ id: 'ch1', is_archived: false });
      mockDb.execute.mockResolvedValueOnce({ insertId: 'msg1' }); // insert
      mockDb.executeTakeFirst.mockResolvedValueOnce({ id: 'msg1', content: 'test', channel_id: 'ch1' }); // findById result

      const result = await service.postMessage({ channelId: 'ch1', content: 'test' }, 'user1');
      
      expect(mockChannelsService.findById).toHaveBeenCalledWith('ch1');
      expect(mockDb.insertInto).toHaveBeenCalledWith('messages');
      // Verify findById was called
      expect(mockDb.selectFrom).toHaveBeenCalledWith('messages');
      expect(result).toBeDefined();
    });

    it('should fail if channel archived', async () => {
      mockChannelsService.findById.mockResolvedValue({ id: 'ch1', is_archived: true });
      await expect(service.postMessage({ channelId: 'ch1', content: 'test' }, 'user1'))
        .rejects.toThrow('Channel is archived');
    });
  });

  describe('deleteMessage', () => {
      it('should tombstone if children exist', async () => {
          // findById
          mockDb.executeTakeFirst.mockResolvedValueOnce({ id: 'msg1', channel_id: 'ch1' });
          // replyCount
          mockDb.executeTakeFirst.mockResolvedValueOnce({ count: 1 });
          
          mockDb.execute
            .mockResolvedValueOnce({}) // update tombstone
            .mockResolvedValueOnce([]); // select attachments (empty)

          await service.deleteMessage('msg1', 'user1');
          
          expect(mockDb.updateTable).toHaveBeenCalledWith('messages');
          expect(mockDb.set).toHaveBeenCalledWith(expect.objectContaining({ is_tombstone: 1 }));
      });
      
      it('should hard delete if no children', async () => {
          // findById
          mockDb.executeTakeFirst.mockResolvedValueOnce({ id: 'msg1', channel_id: 'ch1' });
          // replyCount
          mockDb.executeTakeFirst.mockResolvedValueOnce({ count: 0 });
          
          mockDb.execute
            .mockResolvedValueOnce({}) // insert deleted_messages
            .mockResolvedValueOnce([]) // select attachments (empty)
            .mockResolvedValueOnce({}); // delete message (final)
          
          await service.deleteMessage('msg1', 'user1');
          
          expect(mockDb.insertInto).toHaveBeenCalledWith('deleted_messages');
          expect(mockDb.deleteFrom).toHaveBeenCalledWith('messages');
      });
  });
});
