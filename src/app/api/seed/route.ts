import {NextResponse} from "next/server";
export async function POST(){
 return NextResponse.json({error:"El sembrado de usuarios demo está deshabilitado. Usa una cuenta creada y verificada por el administrador."},{status:410,headers:{"Cache-Control":"no-store"}});
}
