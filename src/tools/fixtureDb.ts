// No connection strings from the environment or project. Local sockets in a
// fresh, unnetworked container. No persisted database, roles or credentials.
export const pg = String.raw`
import os,subprocess,sys,json,pathlib,psycopg,tempfile
work=tempfile.mkdtemp(dir='/tmp')
os.chdir(work)
def run(*args):
    subprocess.run(args,check=True,stdout=subprocess.DEVNULL,timeout=20)
run('initdb','-D','db','-A','trust','--no-locale','-E','UTF8','--no-sync')
run('pg_ctl','-D','db','-l','pg.log','-o',"-k "+work+" -c listen_addresses='' -c fsync=off -c max_connections=16",'-w','start')
admin=psycopg.connect(host=work,dbname='postgres',user='postgres',autocommit=True)
admin.execute('CREATE ROLE trainee LOGIN')
admin.execute('CREATE DATABASE exercise OWNER trainee')
def connect():
    return psycopg.connect(host=work,dbname='exercise',user='trainee',autocommit=True,options='-c statement_timeout=3000')
`;
