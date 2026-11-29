import {PostgreSQL} from './PostgreSQL';
import {SQLite} from './SQLite';
import {IDatabase} from './IDatabase';
import {LocalFilesystem} from './LocalFilesystem';
import {MetricsDelegate} from './MetricsDelegate';
import {IGameStorage, isGameStorage} from './GameStorage';

export class Database {
  private static instance: IDatabase;

  private constructor() {}

  // The database itself behind the metrics, for what is not part of IDatabase (fork: GameStorage.ts)
  private static backend: IDatabase | undefined;

  public static getInstance() {
    if (!Database.instance) {
      Database.backend = Database.createInstance();
      Database.instance = new MetricsDelegate(Database.backend);
    }
    return Database.instance;
  }

  /** Space per game and storing old games without repetition; undefined where the database cannot. */
  public static gameStorage(): IGameStorage | undefined {
    // Tests replace getInstance with their own database, which then stands for the backend
    const database = Database.getInstance();
    const backend = Database.backend ?? database;
    return isGameStorage(backend) ? backend : undefined;
  }

  private static createInstance(): IDatabase {
    if (process.env.POSTGRES_HOST !== undefined) {
      console.log('Connecting to Postgres database.');
      return new PostgreSQL();
    }
    if (process.env.LOCAL_FS_DB !== undefined) {
      console.log('Connecting to local filesystem database.');
      return new LocalFilesystem();
    }
    console.log('Connecting to SQLite database.');
    return new SQLite();
  }
}
