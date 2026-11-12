export type Endpoint = {host?:string;port?:number;database?:string;serviceName?:string;sid?:string;oracleMode?:string;authSource?:string;user?:string;tls?:boolean};
export function connectionOptions(provider:string, endpoint:Endpoint, password:string):Record<string,unknown> {
 const {host,port,database,serviceName,user}=endpoint;
 if(typeof host!=='string'||!host.trim()||!/^[a-zA-Z0-9.-]+$/.test(host))throw new Error('Enter a hostname or IPv4 address without a scheme or path.');
 if(!Number.isInteger(port)||port!<1||port!>65535)throw new Error('Port must be an integer from 1 to 65535.');
 if(typeof user!=='string'||!user.trim())throw new Error('Database username is required.');
 if(provider==='oracle'){
  if(endpoint.oracleMode!==undefined&&!['service','sid'].includes(endpoint.oracleMode))throw new Error('Choose Oracle service name or SID.');
  if(endpoint.oracleMode==='sid'){
   if(typeof endpoint.sid!=='string'||!/^[a-zA-Z0-9_.-]+$/.test(endpoint.sid))throw new Error('Oracle SID is required.');
   return {user,password,connectString:`(DESCRIPTION=(ADDRESS=(PROTOCOL=${endpoint.tls?'TCPS':'TCP'})(HOST=${host})(PORT=${port}))(CONNECT_DATA=(SID=${endpoint.sid})))`};
  }
  if(typeof serviceName!=='string'||!/^[a-zA-Z0-9_.-]+$/.test(serviceName))throw new Error('Oracle service name is required.');
  return {user,password,connectString:`${endpoint.tls?'tcps':'tcp'}://${host}:${port}/${serviceName}`};
 }
 if(typeof database!=='string'||!database.trim())throw new Error('Database name is required.');
 if(provider==='postgres')return {host,port,database,user,password,...(endpoint.tls?{ssl:{rejectUnauthorized:true}}:{})};
 if(provider==='mysql'||provider==='mariadb')return {host,port,database,user,password,connectTimeout:10000,...(endpoint.tls?{ssl:{rejectUnauthorized:true}}:{})};
 if(provider==='mssql')return {server:host,port,database,user,password,options:{encrypt:endpoint.tls!==false,trustServerCertificate:false}};
 if(provider==='mongodb')return {uri:`mongodb://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${encodeURIComponent(database)}?tls=${endpoint.tls===true}&authSource=${encodeURIComponent(endpoint.authSource||database)}`};
 throw new Error('Unsupported database endpoint.');
}
