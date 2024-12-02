import { Column, Entity, OneToOne } from "typeorm";
import { BaseEntity } from "../../../common/entities/base.entity";
import { ProductEntity } from "../../products/entity/product.entity";

@Entity({ name: "tb_discounts" })
export class DiscountEntity extends BaseEntity {
    @Column()
    min: number;

    @Column()
    reduction: number;

    @OneToOne(() => ProductEntity, (product) => product.discounts)
    products: ProductEntity;
}