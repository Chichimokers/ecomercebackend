import {
    BadRequestException,
    Body,
    Controller,
    HttpException,
    HttpStatus,
    Inject,
    Post,
    UnauthorizedException,


} from '@nestjs/common';
import { AuthService } from '../service/auth.service';
import { LoginBody } from '../dto/loginDTO.dto';
import { CreateUserDto } from 'src/subsystems/user/dto';
import { SingUpBody } from '../dto/signupDTO.dto';
import { ApiTags } from '@nestjs/swagger';
import { User } from '../../user/entities/user.entity';
import { CodeService } from '../service/code.service';
import { SingUpBodyVerifcation } from '../dto/verficationDTO.dto';
//import { AuthGuard } from '@nestjs/passport';
import { RefresTokenDTO } from '../dto/refrestoken.dto';
import { stringify } from 'querystring';
import { jwtConstants } from '../constants';
import { ChangepassPetition, ChangepassVerify } from '../dto/Changepass.DTO';

@ApiTags('login')
@Controller('auth')
export class AuthController {
    constructor(
        @Inject(AuthService) private authservice: AuthService,
        @Inject(CodeService) private CodeServices: CodeService,
    ) { }

    // Endpoint para enviar el código de verificación
    @Post('send-verification')
    async sendVerification(@Body() singUpBody: SingUpBody) {
        const userdata: CreateUserDto =
            this.authservice.getUserDataDTO(singUpBody);

        await this.CodeServices.sendVerificationEmail(userdata);

        return { message: 'Verification code sent' };
    }

    @Post('google/token-exchange')
    async googleTokenExchange(@Body() body: { token: string }) {

        console.log("Entrando token exchange")
        const { token } = body;

        // Validar token con Google
        const socialUser =
            await this.authservice.validateGoogleToken(token);

        if (!socialUser?.email) {
            throw new UnauthorizedException('Token de Google inválido');
        }
        console.log(socialUser)

        const user = await this.authservice.validateOAuthuser({
            email: socialUser.email,
            name: socialUser.name,
        });
        console.log(user)

        const tokens = await this.authservice.login(user);
        console.log(tokens)

        return {
            access_token: tokens.access_token,
            refresh_token: tokens.refresh_token,
            expiresIn: 900,
            user: {
                email: user.email,
                name: user.name,
                id: user.id,
            },
        };



    }

    // Mejorar el endpoint de refresh
    @Post('refresh-token')
    async refresh_token(@Body() token: RefresTokenDTO) {
        try {
            const user = await this.authservice.verifirefresh_token(
                token.refresh_token,
            );

            if (!user) {
                throw new UnauthorizedException('Refresh Token revocado');
            }

            // Generar nuevos tokens con rotación
            const tokens = await this.authservice.generateTokens(user);

            // Actualizar en base de datos ANTES de responder
            await this.authservice.updaterefresh_token(
                user.id,
                tokens.refresh_token,
            );

            return {
                access_token: tokens.access_token,
                refresh_token: tokens.refresh_token,
                expiresIn: tokens.expiresIn, // 15 minutos en segundos
            };
        } catch (error) {
            throw new UnauthorizedException(error.message);
        }
    }
    @Post('/change-pass')
    async changepass(@Body() changepass:ChangepassPetition):  Promise<any> {

        return await this.authservice.sendChangePass(changepass.email);


    }

    @Post('/verify-change-pass')
    async verifchangepass(@Body() changepass:ChangepassVerify ) :Promise<any> {

        const ae : boolean = await this.authservice.changepass(changepass)
        if(ae){
            return JSON.stringify({"message":"sucefully password change"})
        }else{
            throw new  HttpException("error",HttpStatus.BAD_REQUEST)
        }

    }

    @Post('/login')
    async Login(@Body() loginBody: LoginBody): Promise<string> {
        try {
            const resultLogin: User = await this.authservice.validateUser(
                loginBody.email,
                loginBody.password,
            );

            if (resultLogin != null) {
                return JSON.stringify(
                    await this.authservice.login(resultLogin),
                );
            } else {
                return JSON.stringify({
                    error: 'login error some parameter are incorrects',
                });
            }
        } catch (UnauthorizedException) {
            return JSON.stringify({ error: UnauthorizedException });
        }
    }

    @Post('/signup')
    async SingUp(@Body() logindata: SingUpBody): Promise<string> {
        try {
            const userdata: CreateUserDto =
                this.authservice.getUserDataDTO(logindata);

                const exist  = this.authservice.userexitst(userdata)
                if(exist != null ){
                  throw new HttpException(exist, HttpStatus.CONFLICT);
                }
            const signupresult =
                await this.authservice.sendVerificationEmailSignUp(userdata);

            if (signupresult != null) {
                return JSON.stringify({ user: signupresult });
            } else {
                return JSON.stringify({ error: 'Error sending email' });
            }
        } catch (UnauthorizedException) {
            return JSON.stringify({ error: UnauthorizedException });
        }
    }
    // Endpoint para verificar el registro
    @Post('verify-code-signup')
    async verifyCode(@Body() logindata: SingUpBodyVerifcation) {
        const verifiedCode: boolean = await this.CodeServices.verifyCode(
            logindata.email,
            logindata.code,
        );

        if (verifiedCode == false) {
            throw new BadRequestException('Invalid code');
        }
        return { message: 'User verified and created, you can login!' };
    }
}
