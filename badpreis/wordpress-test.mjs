/* This generates a WordPress Playground blueprint for an isolated, temporary test site.
   No authentication, URL or shared directory is needed. The test only inserts drafts. */
import './rechnen.js';
import {readFileSync as file} from 'node:fs';
const read=n=>file(new URL(n,import.meta.url),'utf8');
const {rates,fragment}=globalThis.Badpreis;
const db=rates(read('tarife.csv')),sources=JSON.parse(read('quellen.json'));
const examples=[0,1,2].map(n=>Buffer.from(fragment(db,sources,n)).toString('base64'));
const code=String.raw`<?php
require '/wordpress/wp-load.php';
wp_set_current_user(0);
kses_init();
function must_pass($ok,$msg){ if(!$ok){ throw new Exception($msg); } }
must_pass(!current_user_can('unfiltered_html'), 'HTML should be filtered');
$cases = json_decode('${JSON.stringify(examples)}', true);
$total=0;
foreach($cases as $i=>$payload){
    $html=base64_decode($payload,true);
    $block="<!-- wp:html -->\n".$html."\n<!-- /wp:html -->";
    $post=wp_insert_post(wp_slash(array('post_title'=>'Local example '.($i+1),'post_status'=>'draft','post_content'=>$block)),true);
    must_pass(!is_wp_error($post)&&$post>0,'Insert');
    clean_post_cache($post);
    $saved=get_post($post);
    must_pass($saved->post_status==='draft','Draft state');
    $parsed=parse_blocks($saved->post_content);
    must_pass(count($parsed)===1 && $parsed[0]['blockName']==='core/html','One HTML block');
    $out=apply_filters('the_content',$saved->post_content);
    must_pass(substr_count($out,'<table>')===1 && substr_count($out,'<td>')===15,'Table shape');
    must_pass(substr_count($out,'scope="row"')===5 && substr_count($out,'scope="col"')===4,'Headers');
    must_pass(substr_count($out,'<a href=')===4,'Links');
    foreach (['caption','th','td','p','h3','a'] as $tag) {
      $re='~<'.$tag.'\b[^>]*>(.*?)</'.$tag.'>~su';
      preg_match_all($re,$html,$before);
      preg_match_all($re,$out,$after);
      $norm=static function($s){ return preg_replace('/\s+/u',' ',html_entity_decode(wp_strip_all_tags($s),ENT_QUOTES|ENT_HTML5,'UTF-8')); };
      must_pass(array_map($norm,$before[1])===array_map($norm,$after[1]),'Text changed in '.$tag);
    }
    preg_match_all('~href="([^"]*)"~',$html,$oldLinks);
    preg_match_all('~href="([^"]*)"~',$out,$newLinks);
    must_pass(array_map('html_entity_decode',$oldLinks[1])===array_map('html_entity_decode',$newLinks[1]),'Changed sources');
    $total++;
    wp_delete_post($post,true);
}
if(is_dir('/checks'))file_put_contents('/checks/report.json',json_encode(['WordPress'=>get_bloginfo('version'),'PHP'=>phpversion(),'drafts'=>$total,'tableCells'=>15*$total,'links'=>4*$total,'filter'=>!current_user_can('unfiltered_html')]));
`;
console.log(JSON.stringify({steps:[{step:'runPHP',code}]}));
